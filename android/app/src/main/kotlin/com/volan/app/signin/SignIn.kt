package com.volan.app.signin

import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import com.volan.app.api.ApiProblem
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationException.AuthorizationRequestErrors
import net.openid.appauth.AuthorizationException.GeneralErrors
import net.openid.appauth.AuthorizationResponse
import java.time.Duration

/** An access token is not used in its last seconds: the call would arrive after its end. */
private val SPARE = Duration.ofSeconds(30)

/** Why nobody is signed in. The page has a sentence for each. */
enum class SignedOutWhy { READY, CLOSED, REFUSED, FAILED, NO_BROWSER, ENDED, SIGNED_OUT, ONLY_HERE }

/** Which step of the way into Volan the app shows. */
sealed interface Step {
    /** @param before where the way back leads; null at the first start */
    data class ChooseServer(
        val address: String?,
        val before: SignedOut? = null,
        val looking: Boolean = false,
        val fault: AddressFault? = null,
        val problem: ApiProblem? = null,
    ) : Step

    data class SignedOut(
        val server: String,
        val why: SignedOutWhy = SignedOutWhy.READY,
        val doing: Doing? = null,
        val problem: ApiProblem? = null,
    ) : Step

    /** @param name null when the sign-in does not say one */
    data class SignedIn(
        val name: String? = null,
        val doing: Doing? = null,
        val problem: ApiProblem? = null,
    ) : Step
}

enum class Doing { OPENING, SIGNING_IN, SIGNING_OUT }

/**
 * Who is signed in, and the only place that has their tokens. Everything runs on the main thread, one after the other.
 * The browser is opened by the page: it starts each [Intent] of [toOpen] and hands the result to [answered].
 *
 * @param now the time since the phone was started; it goes on when the clock of the phone is set
 */
class SignIn(
    private val kept: Kept,
    private val servers: Servers,
    private val provider: Provider,
    private val now: () -> Duration = { Duration.ofMillis(SystemClock.elapsedRealtime()) },
) {
    private class Fresh(
        val tokens: Tokens,
        val until: Duration,
    )

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val shown = MutableStateFlow<Step>(Step.ChooseServer(null))
    private var fresh: Fresh? = null
    private var place: SignInPlace? = null
    private var refreshing: Deferred<Tokens>? = null

    val step = shown.asStateFlow()

    /** The number of whoever is signed in; null when nobody is, and until the sign-in said it once. */
    val person get() = kept.person
    val toOpen = Channel<Intent>(Channel.UNLIMITED)

    /** Shows at once what is known without a call, and then asks the sign-in. */
    fun start() {
        val server = kept.address ?: return
        if (kept.refreshToken == null) {
            // Also when the token can no longer be read: whoever signs in next may be somebody else
            forget()
            shown.value = Step.SignedOut(server)
        } else {
            renew()
        }
    }

    /** Asks the sign-in once more after it could not be reached. */
    fun renew() {
        if ((shown.value as? Step.SignedIn)?.doing == Doing.SIGNING_OUT) return
        shown.value = Step.SignedIn(kept.name, Doing.SIGNING_IN)
        scope.launch {
            try {
                valid()
            } catch (_: ApiProblem) {
                return@launch // the step says it
            }
        }
    }

    /** For [com.volan.app.api.Calls]. Throws an [ApiProblem] when there is none and none can be had now. */
    suspend fun token(): String = withContext(Dispatchers.Main.immediate) { valid().access }

    fun connect(typed: String) {
        val asked = shown.value as? Step.ChooseServer ?: return
        if (asked.looking) return
        val step = asked.copy(address = typed, fault = null, problem = null)
        scope.launch {
            shown.value =
                try {
                    val address = servers.addressFrom(typed)
                    shown.value = step.copy(looking = true)
                    place = servers.find(address)
                    forget() // what was read belongs to the server before
                    kept.address = address
                    Step.SignedOut(address)
                } catch (e: WrongAddress) {
                    step.copy(fault = e.fault)
                } catch (e: ApiProblem) {
                    step.copy(problem = e)
                }
        }
    }

    fun chooseServer() {
        val step = shown.value as? Step.SignedOut ?: return
        if (step.doing == null) shown.value = Step.ChooseServer(step.server, before = step)
    }

    fun keepServer() {
        val step = shown.value as? Step.ChooseServer ?: return
        if (!step.looking) step.before?.let { shown.value = it }
    }

    /** @param another asks which account: otherwise the one that was refused would be taken again without a question */
    fun signIn(another: Boolean) {
        val step = shown.value as? Step.SignedOut ?: return
        if (step.doing != null) return
        shown.value = step.copy(doing = Doing.OPENING, problem = null)
        scope.launch {
            try {
                val opened = provider.toSignIn(place(step.server), another)
                if (opened == null) shown.value = Step.SignedOut(step.server, SignedOutWhy.NO_BROWSER) else open(opened)
            } catch (e: ApiProblem) {
                shown.value = step.copy(problem = e)
            } catch (_: WrongAddress) {
                shown.value = Step.SignedOut(step.server, SignedOutWhy.FAILED)
            }
        }
    }

    /**
     * Gives the refresh token back, which ends the lasting session of the app, also for a copy of the token. Then the browser opens
     * for a moment and ends its own session. On the phone everything is gone before that. When the token could not be given back,
     * the browser stays closed: its good answer would say that the person is signed out everywhere.
     */
    fun signOut() {
        val step = shown.value as? Step.SignedIn ?: return
        val server = kept.address
        if (step.doing != null || server == null) return
        shown.value = step.copy(doing = Doing.SIGNING_OUT, problem = null)
        scope.launch {
            var why = SignedOutWhy.ONLY_HERE
            var opened: Pair<Intent, Awaited>? = null
            try {
                // An answer that is on its way would otherwise be stored after everything was removed
                val id = refreshing?.takeIf { it.isActive }?.await()?.id ?: fresh?.tokens?.id ?: refresh().id
                // Asked again, so that nobody without a connection is sent to a page that does not open
                val place = servers.find(server)
                // Read only now: the refresh above may have stored a newer one
                val ended = kept.refreshToken?.let { provider.revoke(place, it) } ?: false
                if (ended && id != null) opened = provider.toSignOut(place, id)
            } catch (_: ApiProblem) {
                opened = null
            } catch (_: WrongAddress) {
                opened = null
            } catch (_: SignInEnded) {
                why = SignedOutWhy.SIGNED_OUT // the server had ended it already
            }
            forget()
            if (opened == null) shown.value = Step.SignedOut(server, why) else open(opened)
        }
    }

    /** Whether an address that somebody opened is the answer the app waits for. Any app can open it, with any text. */
    fun isAwaited(address: Uri): Boolean {
        val state = kept.awaited?.state ?: return false
        return provider.isReturn(address) && address.getQueryParameter("state") == state
    }

    /** The browser is closed: with an answer that [isAwaited] let through, or without one. */
    fun answered(result: Intent?) {
        val server = kept.address ?: return
        val awaited = kept.awaited ?: return
        kept.awaited = null
        val fault = result?.let(AuthorizationException::fromIntent)
        val answer = result?.let(AuthorizationResponse::fromIntent)
        when {
            awaited.signOut -> {
                shown.value =
                    Step.SignedOut(server, if (result != null && fault == null) SignedOutWhy.SIGNED_OUT else SignedOutWhy.ONLY_HERE)
            }

            answer != null -> {
                redeem(server, answer)
            }

            else -> {
                shown.value = Step.SignedOut(server, whyOf(fault))
            }
        }
    }

    /** The app was closed while the browser was open, so no answer comes any more. */
    fun startedAnew() {
        if (kept.awaited == null) return
        if ((shown.value as? Step.SignedOut)?.doing == null && (shown.value as? Step.SignedIn)?.doing == null) {
            kept.awaited = null
        } else {
            answered(null)
        }
    }

    private fun whyOf(fault: AuthorizationException?) =
        when (fault) {
            null, GeneralErrors.USER_CANCELED_AUTH_FLOW -> SignedOutWhy.CLOSED
            GeneralErrors.PROGRAM_CANCELED_AUTH_FLOW -> SignedOutWhy.NO_BROWSER
            AuthorizationRequestErrors.ACCESS_DENIED -> SignedOutWhy.REFUSED
            else -> SignedOutWhy.FAILED
        }

    private fun redeem(
        server: String,
        answer: AuthorizationResponse,
    ) {
        shown.value = Step.SignedOut(server, doing = Doing.SIGNING_IN)
        scope.launch {
            shown.value =
                try {
                    val tokens = provider.redeem(answer)
                    forget() // nothing of whoever was here before
                    accept(tokens)
                    Step.SignedIn(tokens.name)
                } catch (e: ApiProblem) {
                    Step.SignedOut(server, SignedOutWhy.FAILED)
                } catch (_: SignInEnded) {
                    Step.SignedOut(server, SignedOutWhy.FAILED)
                }
        }
    }

    private fun open(opened: Pair<Intent, Awaited>) {
        kept.awaited = opened.second
        toOpen.trySend(opened.first)
    }

    private suspend fun place(server: String) = place ?: servers.find(server).also { place = it }

    private suspend fun valid(): Tokens {
        val step = shown.value as? Step.SignedIn
        // While signing out nothing new is asked for: the answer could come after everything was removed, and be stored
        if (step == null || step.doing == Doing.SIGNING_OUT) throw ApiProblem("NOT_SIGNED_IN")
        fresh?.takeIf { now() < it.until }?.let { return it.tokens }
        try {
            val tokens = refresh()
            if (shown.value == step) shown.value = Step.SignedIn(tokens.name ?: step.name)
            return tokens
        } catch (e: ApiProblem) {
            if (shown.value == step) shown.value = Step.SignedIn(step.name, problem = e)
            throw e
        } catch (_: SignInEnded) {
            val server = kept.address
            if (shown.value == step && server != null) {
                forget()
                shown.value = Step.SignedOut(server, SignedOutWhy.ENDED)
            }
            throw ApiProblem("NOT_SIGNED_IN")
        }
    }

    /**
     * All who ask at the same moment wait for the same answer, because a refresh token works only once. It belongs to nobody
     * who waits: a page that is closed meanwhile does not stop it, and the new token is stored.
     */
    private suspend fun refresh(): Tokens {
        val running = refreshing?.takeIf { it.isActive } ?: scope.async { askForNew() }.also { refreshing = it }
        return running.await()
    }

    private suspend fun askForNew(): Tokens {
        val server = kept.address
        val used = kept.refreshToken
        if (server == null || used == null) throw SignInEnded()
        try {
            return provider.refresh(place(server), used).also(::accept)
        } catch (_: WrongAddress) {
            throw ApiProblem("SYSTEM_UNAVAILABLE", againHelps = true)
        }
    }

    private fun accept(tokens: Tokens) {
        tokens.refresh?.let { kept.refreshToken = it }
        tokens.name?.let { kept.name = it }
        tokens.person?.let { kept.person = it }
        fresh = Fresh(tokens, now() + tokens.lasts - SPARE)
    }

    private fun forget() {
        fresh = null
        kept.forgetPerson()
    }
}
