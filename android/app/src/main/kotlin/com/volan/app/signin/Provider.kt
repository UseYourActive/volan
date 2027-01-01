package com.volan.app.signin

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.net.toUri
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import net.openid.appauth.AppAuthConfiguration
import net.openid.appauth.AuthState
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationException.GeneralErrors
import net.openid.appauth.AuthorizationException.TokenRequestErrors
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.AuthorizationService
import net.openid.appauth.EndSessionRequest
import net.openid.appauth.GrantTypeValues
import net.openid.appauth.ResponseTypeValues
import net.openid.appauth.TokenRequest
import net.openid.appauth.TokenResponse
import okhttp3.FormBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okio.BufferedSink
import java.io.IOException
import java.io.InterruptedIOException
import java.net.HttpURLConnection
import java.net.HttpURLConnection.HTTP_OK
import java.net.URL
import java.time.Duration
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

private const val CLIENT = "android"

/** Together the 15 seconds that every call has. */
private val PATIENCE_CONNECT = Duration.ofSeconds(5)
private val PATIENCE_READ = Duration.ofSeconds(10)

/**
 * What the sign-in gives. Of the tokens only [refresh] is ever stored.
 *
 * @param person the number of the person at the sign-in (`sub`). It stays the same, a [name] may change or belong to two people
 */
class Tokens(
    val access: String,
    val refresh: String?,
    val id: String?,
    val name: String?,
    val person: String?,
    val lasts: Duration,
)

/** The sign-in no longer knows this person: signing in again is the only way. */
class SignInEnded : Exception()

/**
 * Speaks OpenID Connect with the sign-in. The protocol is in the library AppAuth, except for [revoke], which it does not have.
 *
 * @param patience how long [revoke] waits for its answer
 */
class Provider(
    private val context: Context,
    patience: Duration = Duration.ofSeconds(15),
) {
    // One limit for the whole call, as in Calls. The three others would end it after 10 seconds of silence
    private val revoking =
        OkHttpClient
            .Builder()
            .callTimeout(patience)
            .connectTimeout(Duration.ZERO)
            .readTimeout(Duration.ZERO)
            .writeTimeout(Duration.ZERO)
            .followRedirects(false) // the token goes to no other address
            .build()

    /** Where the browser comes back to: `com.volan.app:/signed-in`. */
    private val back = "${context.packageName}:/signed-in".toUri()

    fun isReturn(address: Uri): Boolean =
        address
            .buildUpon()
            .clearQuery()
            .fragment(null)
            .build() == back

    /** What opens the browser, or null when the phone has none. */
    fun toSignIn(
        place: SignInPlace,
        another: Boolean,
    ): Pair<Intent, Awaited>? {
        val request =
            AuthorizationRequest
                .Builder(place.addresses, CLIENT, ResponseTypeValues.CODE, back)
                .setScopes("openid", "profile", "offline_access")
                .setUiLocales(context.getString(R.string.language))
                .setPrompt(if (another) "select_account" else null)
                .setAdditionalParameters(listOfNotNull(place.provider?.let { "kc_idp_hint" to it }).toMap())
                .build()
        return open { it.getAuthorizationRequestIntent(request, tab()) }?.to(Awaited(request.state!!, signOut = false))
    }

    /** As [toSignIn]. Null also when the sign-in offers no way to end a session. */
    fun toSignOut(
        place: SignInPlace,
        idToken: String,
    ): Pair<Intent, Awaited>? {
        if (place.addresses.endSessionEndpoint == null) return null
        val request =
            EndSessionRequest
                .Builder(place.addresses)
                .setIdTokenHint(idToken)
                .setPostLogoutRedirectUri(back)
                .setUiLocales(context.getString(R.string.language))
                .build()
        return open { it.getEndSessionRequestIntent(request, tab()) }?.to(Awaited(request.state!!, signOut = true))
    }

    suspend fun redeem(answer: AuthorizationResponse): Tokens = ask(answer.createTokenExchangeRequest())

    suspend fun refresh(
        place: SignInPlace,
        refreshToken: String,
    ): Tokens =
        ask(
            TokenRequest
                .Builder(place.addresses, CLIENT)
                .setGrantType(GrantTypeValues.REFRESH_TOKEN)
                .setRefreshToken(refreshToken)
                .build(),
        )

    /**
     * Gives a refresh token back (RFC 7009): it and its session stop working, also for a copy.
     *
     * @return whether that is sure. A 200 is, whatever its body says: `invalid_token` means that the sign-in does not know it any more
     */
    suspend fun revoke(
        place: SignInPlace,
        refreshToken: String,
    ): Boolean {
        val address = place.revocation ?: return false
        val form =
            FormBody
                .Builder()
                .add("client_id", CLIENT)
                .add("token", refreshToken)
                .build()
        val request =
            Request
                .Builder()
                .url(address)
                .post(SentOnce(form))
                .build()
        return withContext(Dispatchers.IO) {
            try {
                revoking.newCall(request).execute().use { it.code == HTTP_OK }
            } catch (_: IOException) {
                false
            }
        }
    }

    private fun tab() = CustomTabsIntent.Builder().build()

    private fun open(intent: (AuthorizationService) -> Intent): Intent? {
        val service = AuthorizationService(context)
        return try {
            intent(service)
        } catch (_: ActivityNotFoundException) {
            null
        } finally {
            service.dispose()
        }
    }

    private suspend fun ask(request: TokenRequest): Tokens {
        val service = AuthorizationService(context, CALLS)
        return try {
            suspendCancellableCoroutine { waiting ->
                service.performTokenRequest(request) { answer, fault ->
                    val tokens = answer?.let(::tokensIn)
                    if (tokens != null) waiting.resume(tokens) else waiting.resumeWithException(problemOf(fault))
                }
            }
        } finally {
            service.dispose()
        }
    }

    private fun tokensIn(answer: TokenResponse): Tokens? {
        val idToken = AuthState().apply { update(answer, null) }.parsedIdToken
        val said = idToken?.additionalClaims.orEmpty()
        val until = answer.accessTokenExpirationTime
        return Tokens(
            access = answer.accessToken ?: return null,
            refresh = answer.refreshToken,
            id = answer.idToken,
            name = (said["name"] ?: said["preferred_username"]) as? String,
            person = idToken?.subject,
            lasts = if (until == null) Duration.ZERO else Duration.ofMillis(until - System.currentTimeMillis()),
        )
    }

    /** Only a clear "no" ends the sign-in. Everything else may be over in a moment. Texts of the server go no further. */
    private fun problemOf(fault: AuthorizationException?): Exception =
        when (fault) {
            TokenRequestErrors.INVALID_GRANT -> {
                SignInEnded()
            }

            GeneralErrors.NETWORK_ERROR -> {
                val late = fault?.cause is InterruptedIOException
                ApiProblem(if (late) OwnCode.NO_ANSWER_IN_TIME else OwnCode.NO_CONNECTION, againHelps = true)
            }

            GeneralErrors.JSON_DESERIALIZATION_ERROR, null -> {
                ApiProblem("SYSTEM_UNAVAILABLE", againHelps = true)
            }

            else -> {
                ApiProblem(OwnCode.UNKNOWN, againHelps = true)
            }
        }

    /** Otherwise the library sends a call again by itself, such as after a 503 with `Retry-After: 0`. */
    private class SentOnce(
        private val body: RequestBody,
    ) : RequestBody() {
        override fun contentType() = body.contentType()

        override fun contentLength() = body.contentLength()

        override fun writeTo(sink: BufferedSink) = body.writeTo(sink)

        override fun isOneShot() = true
    }

    private companion object {
        /**
         * For the calls without a browser. The library would refuse every `http`; here the network setting of the build does it,
         * and [Servers] looked at the addresses before.
         */
        val CALLS: AppAuthConfiguration =
            AppAuthConfiguration
                .Builder()
                .setBrowserMatcher { false }
                .setSkipIssuerHttpsCheck(true)
                .setConnectionBuilder { address ->
                    (URL(address.toString()).openConnection() as HttpURLConnection).apply {
                        connectTimeout = PATIENCE_CONNECT.toMillis().toInt()
                        readTimeout = PATIENCE_READ.toMillis().toInt()
                        instanceFollowRedirects = false
                        // On a connection that is kept, Android may send a call again by itself; a refresh token works only once
                        setRequestProperty("Connection", "close")
                    }
                }.build()
    }
}
