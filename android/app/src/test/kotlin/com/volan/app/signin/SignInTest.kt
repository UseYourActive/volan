package com.volan.app.signin

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.net.toUri
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.garage.Car
import com.volan.app.garage.KeptGarage
import com.volan.app.signin.PlayedVolan.Companion.ANNA
import com.volan.app.signin.PlayedVolan.Companion.REFRESH
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.SocketEffect
import net.openid.appauth.AuthorizationException.AuthorizationRequestErrors
import net.openid.appauth.AuthorizationException.GeneralErrors
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.EndSessionRequest
import net.openid.appauth.EndSessionResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.File
import java.time.Duration
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
class SignInTest {
    @get:Rule
    val volan = PlayedVolan()

    private var time = Duration.ofHours(1)

    @Test
    fun aPersonSignsInAndSeesTheirName() {
        val signIn = signedIn()
        assertEquals(Step.SignedIn(ANNA), signIn.step.value)
        val sent = volan.asked.single()
        assertEquals("authorization_code", sent["grant_type"])
        assertEquals("the-code", sent["code"])
        assertTrue("No PKCE", sent["code_verifier"].orEmpty().length >= 43)
    }

    @Test
    fun theBrowserIsAskedForACodeWithPkceInTheLanguageOfTheApp() {
        volan.config = { volan.json("""{"signIn":{"authority":"${volan.address}/login","clientId":"web","provider":"google"}}""") }
        val page = opened(ready().apply { signIn(another = false) })
        val back = "${volan.context.packageName}:/signed-in"
        val expected =
            mapOf(
                "client_id" to "android",
                "response_type" to "code",
                "code_challenge_method" to "S256",
                "redirect_uri" to back,
                "scope" to "openid profile offline_access",
                "ui_locales" to "en",
                "kc_idp_hint" to "google",
                "prompt" to null,
            )
        assertEquals(expected, expected.mapValues { page.getQueryParameter(it.key) })
    }

    @Test
    fun aNewStartKeepsThePersonSignedInWithoutTheBrowser() {
        signedIn()
        val again = volan.signIn()
        assertEquals(Step.SignedIn(ANNA, Doing.SIGNING_IN), again.step.value)
        waitUntil("signed in") { again.step.value == Step.SignedIn(ANNA) }
        assertEquals(mapOf("grant_type" to "refresh_token", "refresh_token" to "$REFRESH-1", "client_id" to "android"), volan.asked.last())
        assertTrue("The browser was opened", again.toOpen.isEmpty)
        assertEquals("$REFRESH-2", volan.kept.refreshToken)
    }

    @Test
    fun theStoredFileDoesNotHoldTheRefreshToken() {
        signedIn()
        assertEquals("$REFRESH-1", volan.kept.refreshToken)
        val files = files()
        assertTrue("Nothing was stored: $files", files.any { it.name == "person.xml" })
        val secrets = listOf(REFRESH, "access-1", volan.idTokens.last())
        for (file in files) for (secret in secrets) assertFalse("$secret stands in $file", secret in file.readText())
    }

    @Test
    fun tenCallsAtOnceRefreshOnce() {
        val signIn = signedIn()
        time += Duration.ofHours(1) // the access token is over
        val calls = List(10) { CoroutineScope(Dispatchers.IO).async { signIn.token() } }
        waitUntil("all ten have an answer") { calls.all { it.isCompleted } }
        assertEquals(setOf("access-2"), calls.map { it.getCompleted() }.toSet())
        assertEquals(listOf("authorization_code", "refresh_token"), volan.asked.map { it["grant_type"] })
    }

    @Test
    fun aTokenThatIsStillGoodIsUsedAgain() {
        val signIn = signedIn()
        time += Duration.ofMinutes(59)
        assertEquals("access-1", tokenOf(signIn).getOrThrow())
        time += Duration.ofSeconds(31)
        assertEquals("access-2", tokenOf(signIn).getOrThrow())
    }

    @Test
    fun aCallerWhoLeavesDoesNotStopTheRefreshAndTheNextGetsANewToken() {
        val signIn = signedIn()
        time += Duration.ofHours(1)
        val left = CoroutineScope(Dispatchers.Main.immediate).async { signIn.token() }
        waitUntil("asked") { volan.asked.size == 2 }
        left.cancel()
        waitUntil("the new token is stored") { volan.kept.refreshToken == "$REFRESH-2" }
        time += Duration.ofHours(1)
        assertEquals("access-3", tokenOf(signIn).getOrThrow())
    }

    @Test
    fun aRefusedRefreshSignsOutAndRemovesTheData() {
        val signIn = signedIn()
        time += Duration.ofHours(1)
        volan.token = { volan.json("""{"error":"invalid_grant"}""", 400) }
        assertEquals("NOT_SIGNED_IN", problemOf(signIn).code)
        assertEquals(Step.SignedOut(volan.address, SignedOutWhy.ENDED), signIn.step.value)
        assertNothingOfThePersonIsLeft()
    }

    @Test
    fun aFaultOfTheServerKeepsTheSignIn() {
        val html =
            MockResponse
                .Builder()
                .code(503)
                .body("<h1>Later</h1>")
                .build()
        val faults =
            listOf(
                html,
                volan.json("""{"message":"no"}""", 503),
                volan.json("""{"error":"temporarily_unavailable"}""", 503),
                volan.json("{}"),
            )
        for (fault in faults) {
            val signIn = signedIn()
            time += Duration.ofHours(1)
            volan.token = { fault }
            assertTrue(problemOf(signIn).againHelps)
            val step = signIn.step.value as Step.SignedIn
            assertEquals(ANNA, step.name)
            assertTrue(step.problem!!.againHelps)
            assertTrue(volan.kept.refreshToken!!.startsWith(REFRESH))
        }
    }

    @Test
    fun noConnectionKeepsTheSignInAndTryingAgainHelps() {
        val signIn = signedIn()
        val good = volan.token
        volan.token = { MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build() }
        time += Duration.ofHours(1)
        assertEquals(OwnCode.NO_CONNECTION, problemOf(signIn).code)
        assertEquals("$REFRESH-1", volan.kept.refreshToken)
        volan.token = good
        signIn.renew()
        waitUntil("signed in again") { signIn.step.value == Step.SignedIn(ANNA) }
    }

    @Test
    fun aStartWithoutAConnectionKeepsTheSignIn() {
        signedIn()
        volan.switchOff()
        val again = volan.signIn()
        waitUntil("the problem is shown") { (again.step.value as Step.SignedIn).problem != null }
        assertEquals(OwnCode.NO_CONNECTION, (again.step.value as Step.SignedIn).problem!!.code)
        assertEquals("$REFRESH-1", volan.kept.refreshToken)
    }

    @Test
    fun onlyTheAnswerThatIsWaitedForIsLetThrough() {
        val signIn = ready()
        val back = "${volan.context.packageName}:/signed-in"
        assertFalse("Nobody signs in", signIn.isAwaited("$back?code=x&state=y".toUri()))
        assertFalse("Nobody signs in", signIn.isAwaited("$back?code=x".toUri()))
        signIn.signIn(another = false)
        val state = opened(signIn).getQueryParameter("state")!!
        for (foreign in listOf(
            "$back?code=x&state=y",
            "$back?code=x",
            "$back?error=access_denied&state=y",
            "$back/more?state=$state",
            "evil:/?state=$state",
        )) {
            assertFalse(foreign, signIn.isAwaited(foreign.toUri()))
        }
        assertTrue(signIn.isAwaited("$back?code=x&state=$state".toUri()))
        assertTrue("After Android ended the app", volan.signIn().isAwaited("$back?error=access_denied&state=$state".toUri()))
        signIn.answered(GeneralErrors.USER_CANCELED_AUTH_FLOW.toIntent())
        assertFalse("It is over", signIn.isAwaited("$back?code=x&state=$state".toUri()))
    }

    @Test
    fun aResultWithoutASignInHavingBegunChangesNothing() {
        val signIn = ready()
        val before = signIn.step.value
        signIn.answered(AuthorizationRequestErrors.ACCESS_DENIED.toIntent())
        assertEquals(before, signIn.step.value)
    }

    @Test
    fun everyEndWithoutASignInHasItsReason() {
        val reasons =
            mapOf(
                AuthorizationRequestErrors.ACCESS_DENIED.toIntent() to SignedOutWhy.REFUSED,
                GeneralErrors.USER_CANCELED_AUTH_FLOW.toIntent() to SignedOutWhy.CLOSED,
                GeneralErrors.PROGRAM_CANCELED_AUTH_FLOW.toIntent() to SignedOutWhy.NO_BROWSER,
                AuthorizationRequestErrors.SERVER_ERROR.toIntent() to SignedOutWhy.FAILED,
                null to SignedOutWhy.CLOSED,
            )
        val signIn = ready()
        for ((result, why) in reasons) {
            signIn.signIn(another = false)
            opened(signIn)
            signIn.answered(result)
            assertEquals(Step.SignedOut(volan.address, why), signIn.step.value)
        }
    }

    @Test
    fun anotherAccountIsAskedFor() {
        val page = opened(ready().apply { signIn(another = true) })
        assertEquals("select_account", page.getQueryParameter("prompt"))
    }

    @Test
    fun aCodeThatIsRefusedDoesNotSignIn() {
        for (answer in listOf(volan.json("""{"error":"invalid_grant"}""", 400), volan.json("", 503), volan.tokens(nonce = "foreign"))) {
            val signIn = ready()
            volan.token = { answer }
            signIn.signIn(another = false)
            signIn.answered(answerTo(request(signIn)))
            waitUntil("it failed") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.FAILED) }
            assertNull(volan.kept.refreshToken)
        }
    }

    @Test
    fun aPhoneWithoutABrowserSaysSo() {
        val signIn = ready(browser = false)
        signIn.signIn(another = false)
        waitUntil("it says so") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.NO_BROWSER) }
    }

    @Test
    fun aSignInThatCannotBeReachedOffersToTryAgain() {
        ready()
        volan.switchOff()
        val signIn = volan.signIn()
        signIn.signIn(another = false)
        waitUntil("the problem is shown") { (signIn.step.value as Step.SignedOut).problem != null }
        assertNull((signIn.step.value as Step.SignedOut).doing)
    }

    @Test
    fun aSignInThatIsNoLongerThereSaysThatItFailed() {
        ready()
        volan.config = { MockResponse(404) }
        val signIn = volan.signIn()
        signIn.signIn(another = false)
        waitUntil("it failed") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.FAILED) }
    }

    @Test
    fun aSecondPersonFindsNothingOfTheFirst() {
        val signIn = signedIn()
        keepACar()
        signIn.signOut()
        intent(signIn)
        assertEquals("After signing out", emptyList<String>(), volan.context.databaseList().toList())

        // Android took the key away, so nobody was signed out: the data goes at the next start
        volan.kept.refreshToken = "x"
        volan.context
            .getSharedPreferences("person", Context.MODE_PRIVATE)
            .edit()
            .putString("token", "unreadable")
            .commit()
        keepACar()
        val later = volan.signIn()
        assertEquals(Step.SignedOut(volan.address), later.step.value)
        assertEquals("After a lost key", emptyList<String>(), volan.context.databaseList().toList())

        keepACar()
        later.chooseServer()
        later.connect(volan.address)
        waitUntil("connected") { later.step.value == Step.SignedOut(volan.address) }
        assertEquals("After a change of the server", emptyList<String>(), volan.context.databaseList().toList())
    }

    @Test
    fun signingOutEndsTheSessionAndLeavesNothingOfThePerson() {
        val signIn = signedIn()
        signIn.signOut()
        val request = signOutRequest(signIn)
        assertTrue("The session is not named", request.idTokenHint!!.isNotEmpty())
        assertEquals("${volan.context.packageName}:/signed-in", request.postLogoutRedirectUri.toString())
        assertNothingOfThePersonIsLeft() // already before the browser is back
        assertEquals("NOT_SIGNED_IN", problemOf(signIn).code)
        assertEquals(Doing.SIGNING_OUT, (signIn.step.value as Step.SignedIn).doing)
        signIn.answered(
            EndSessionResponse
                .Builder(request)
                .setState(request.state)
                .build()
                .toIntent(),
        )
        assertEquals(Step.SignedOut(volan.address, SignedOutWhy.SIGNED_OUT), signIn.step.value)
        assertNothingOfThePersonIsLeft()
        assertEquals(Step.SignedOut(volan.address), volan.signIn().step.value)
    }

    @Test
    fun aCallDuringSigningOutStoresNothingAgain() {
        val signIn = signedIn()
        time += Duration.ofHours(1) // the access token is over, so a call would need a new one
        val config = volan.config
        val token = volan.token
        val configMayCome = CountDownLatch(1)
        val tokenMayCome = CountDownLatch(1)
        volan.token = { token(it).also { tokenMayCome.await() } }
        volan.config = { config().also { configMayCome.await() } }
        signIn.signOut()
        signIn.renew()
        assertEquals("Trying again took the place of signing out", Step.SignedIn(ANNA, Doing.SIGNING_OUT), signIn.step.value)
        val call = CoroutineScope(Dispatchers.Main.immediate).async { runCatching { signIn.token() } }
        // Without the refusal the refresh has now reached the server, and its answer comes after everything was removed
        waitUntil("the call was refused or asks the server") { call.isCompleted || volan.asked.size == 2 }
        configMayCome.countDown()
        signOutRequest(signIn)
        tokenMayCome.countDown()
        waitUntil("the call is over") { call.isCompleted }
        assertNothingOfThePersonIsLeft()
        assertEquals("NOT_SIGNED_IN", (call.getCompleted().exceptionOrNull() as ApiProblem).code)
    }

    @Test
    fun signingOutWithoutAnAnswerSaysThatTheServerMayStillKnowIt() {
        val signIn = signedIn()
        signIn.signOut()
        opened(signIn)
        signIn.answered(GeneralErrors.USER_CANCELED_AUTH_FLOW.toIntent())
        assertEquals(Step.SignedOut(volan.address, SignedOutWhy.ONLY_HERE), signIn.step.value)
    }

    @Test
    fun signingOutWithoutAConnectionDoesNotOpenTheBrowser() {
        val signIn = signedIn()
        volan.switchOff()
        signIn.signOut()
        waitUntil("signed out") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.ONLY_HERE) }
        assertTrue(signIn.toOpen.isEmpty)
        assertNothingOfThePersonIsLeft()
    }

    @Test
    fun signingOutWhereNoSessionCanBeEndedDoesNotPromiseIt() {
        volan.metadata = { volan.addresses(signOut = false) }
        val signIn = signedIn()
        signIn.signOut()
        waitUntil("signed out") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.ONLY_HERE) }
    }

    @Test
    fun signingOutOfASessionThatIsOverIsDone() {
        signedIn()
        volan.token = { volan.json("""{"error":"temporarily_unavailable"}""", 503) }
        val again = volan.signIn()
        waitUntil("the problem is shown") { (again.step.value as Step.SignedIn).problem != null }
        volan.token = { volan.json("""{"error":"invalid_grant"}""", 400) }
        again.signOut()
        waitUntil("signed out") { again.step.value == Step.SignedOut(volan.address, SignedOutWhy.SIGNED_OUT) }
        assertTrue("There was nothing to give back", volan.revoked.isEmpty())
        assertTrue("The browser was opened", again.toOpen.isEmpty)
        assertNothingOfThePersonIsLeft()
    }

    @Test
    fun signingOutGivesTheNewestRefreshTokenBackBeforeTheBrowserOpens() {
        for (answer in listOf(MockResponse(200), volan.json("""{"error":"invalid_token"}"""))) {
            volan.revoked.clear()
            val signIn = signedIn()
            time += Duration.ofHours(1)
            assertTrue(tokenOf(signIn).isSuccess) // so that the stored token is not the first one
            val newest = volan.kept.refreshToken!!
            val mayCome = CountDownLatch(1)
            volan.revoke = { answer.also { mayCome.await() } }
            signIn.signOut()
            waitUntil("the token is given back") { volan.revoked.isNotEmpty() }
            PlayedVolan.letAnswersArrive()
            assertTrue("The browser did not wait", signIn.toOpen.isEmpty)
            mayCome.countDown()
            val request = signOutRequest(signIn)
            assertEquals(listOf(mapOf("client_id" to "android", "token" to newest)), volan.revoked.toList())
            assertNothingOfThePersonIsLeft()
            signIn.answered(
                EndSessionResponse
                    .Builder(request)
                    .setState(request.state)
                    .build()
                    .toIntent(),
            )
            assertEquals(Step.SignedOut(volan.address, SignedOutWhy.SIGNED_OUT), signIn.step.value)
        }
    }

    @Test
    fun signingOutDuringARefreshGivesBackTheTokenOfItsAnswer() {
        val signIn = signedIn()
        time += Duration.ofHours(1)
        val token = volan.token
        val mayCome = CountDownLatch(1)
        volan.token = { token(it).also { mayCome.await() } }
        val call = CoroutineScope(Dispatchers.Main.immediate).async { runCatching { signIn.token() } }
        waitUntil("the refresh is running") { volan.asked.size == 2 }
        signIn.signOut()
        PlayedVolan.letAnswersArrive()
        assertTrue("The refresh was not waited for", volan.revoked.isEmpty())
        mayCome.countDown()
        signOutRequest(signIn)
        assertEquals(listOf("$REFRESH-2"), volan.revoked.map { it["token"] })
        waitUntil("the call is over") { call.isCompleted }
        assertNothingOfThePersonIsLeft()
    }

    @Test
    fun signingOutWithoutAConnectionToTheRevocationIsOnlyHere() =
        assertOnlyHere { volan.revoke = { MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build() } }

    @Test
    fun signingOutWithoutAnAnswerInTimeIsOnlyHere() =
        assertOnlyHere(Provider(volan.context, patience = Duration.ofMillis(500))) {
            volan.revoke = { MockResponse.Builder().headersDelay(5, TimeUnit.SECONDS).build() }
        }

    @Test
    fun signingOutWithARefusedRevocationIsOnlyHere() =
        assertOnlyHere { volan.revoke = { volan.json("""{"error":"invalid_request"}""", 400) } }

    @Test
    fun signingOutWithAFaultOfTheServerIsOnlyHereAndAsksOnce() =
        assertOnlyHere {
            // With this header the library would send the call again by itself
            volan.revoke = {
                MockResponse
                    .Builder()
                    .code(503)
                    .addHeader("Retry-After", "0")
                    .build()
            }
        }

    @Test
    fun signingOutWhereNoTokenIsTakenBackIsOnlyHere() = assertOnlyHere(asked = 0) { volan.metadata = { volan.addresses(revoke = false) } }

    @Test
    fun theSignInHasFifteenSecondsToTakeATokenBack() {
        val seconds = ConcurrentLinkedQueue(listOf(12L, 17L))
        volan.revoke = { MockResponse.Builder().headersDelay(seconds.remove(), TimeUnit.SECONDS).build() }
        runBlocking(Dispatchers.Default) {
            val place = Servers { true }.find(volan.address)
            val answers = List(2) { async { Provider(volan.context).revoke(place, REFRESH) } }.map { it.await() }
            assertEquals("One came in time and one too late", setOf(true, false), answers.toSet())
        }
    }

    @Test
    fun anAppThatWasClosedWhileTheBrowserWasOpenCanSignInAgain() {
        val signIn = ready()
        signIn.signIn(another = false)
        opened(signIn)
        signIn.startedAnew()
        assertEquals(Step.SignedOut(volan.address, SignedOutWhy.CLOSED), signIn.step.value)

        signIn.signIn(another = false)
        opened(signIn)
        val later = volan.signIn()
        later.startedAnew()
        assertEquals(Step.SignedOut(volan.address), later.step.value)
        assertNull(volan.kept.awaited)
    }

    @Test
    fun aKeyThatIsGoneMeansSigningInAgain() {
        signedIn()
        val other = Kept(volan.context) { javax.crypto.spec.SecretKeySpec(ByteArray(32) { 8 }, "AES") }
        assertNull(other.refreshToken)
    }

    @Test
    fun theSameTokenIsNeverStoredInTheSameForm() {
        fun stored() = files().single { it.name == "person.xml" }.readText()
        volan.kept.refreshToken = "a"
        val first = stored()
        volan.kept.refreshToken = "a"
        assertNotEquals(first, stored())
    }

    /** @param asked how often the token is given back, although that does not work */
    private fun assertOnlyHere(
        provider: Provider = Provider(volan.context),
        asked: Int = 1,
        breakIt: () -> Unit,
    ) {
        val signIn = signedIn(provider)
        breakIt()
        signIn.signOut()
        waitUntil("signed out") { signIn.step.value == Step.SignedOut(volan.address, SignedOutWhy.ONLY_HERE) }
        assertTrue("The browser was opened", signIn.toOpen.isEmpty)
        assertEquals(asked, volan.revoked.size)
        assertNothingOfThePersonIsLeft()
    }

    private fun ready(
        browser: Boolean = true,
        provider: Provider = Provider(volan.context),
    ): SignIn {
        if (browser) volan.installBrowser()
        volan.kept.address = null
        volan.kept.forgetPerson()
        val signIn = volan.signIn(provider) { time }
        signIn.connect(volan.address)
        waitUntil("the server is found") { signIn.step.value == Step.SignedOut(volan.address) }
        return signIn
    }

    private fun keepACar() {
        val kept =
            CoroutineScope(
                Dispatchers.Main.immediate,
            ).async { KeptGarage(volan.context).use { putCars(listOf(Car("1", "Family car"))) } }
        waitUntil("a car is kept") { kept.isCompleted }
        assertEquals(listOf("garage"), volan.context.databaseList().filter { it == "garage" })
    }

    private fun signedIn(provider: Provider = Provider(volan.context)): SignIn {
        val signIn = ready(provider = provider)
        signIn.signIn(another = false)
        val request = request(signIn)
        volan.token = { volan.tokens(nonce = request.nonce) }
        signIn.answered(answerTo(request))
        waitUntil("signed in") { signIn.step.value == Step.SignedIn(ANNA) }
        return signIn
    }

    private fun intent(signIn: SignIn): Intent {
        var found: Intent? = null
        waitUntil("the browser is opened") {
            signIn.toOpen
                .tryReceive()
                .getOrNull()
                ?.also { found = it } != null
        }
        return found!!
    }

    private fun opened(signIn: SignIn): Uri =
        @Suppress("DEPRECATION")
        intent(signIn).getParcelableExtra<Intent>("authIntent")!!.data!!

    private fun request(signIn: SignIn) = AuthorizationRequest.jsonDeserialize(intent(signIn).getStringExtra("authRequest")!!)

    private fun signOutRequest(signIn: SignIn) = EndSessionRequest.jsonDeserialize(intent(signIn).getStringExtra("authRequest")!!)

    private fun answerTo(request: AuthorizationRequest) =
        AuthorizationResponse
            .Builder(request)
            .setAuthorizationCode("the-code")
            .setState(request.state)
            .build()
            .toIntent()

    private fun tokenOf(signIn: SignIn): Result<String> {
        val call = CoroutineScope(Dispatchers.Main.immediate).async { runCatching { signIn.token() } }
        waitUntil("the token or its problem is there") { call.isCompleted }
        return call.getCompleted()
    }

    private fun problemOf(signIn: SignIn) = tokenOf(signIn).exceptionOrNull() as ApiProblem

    private fun files() =
        File(volan.context.dataDir.path)
            .walk()
            .filter { it.isFile }
            .toList()

    private fun assertNothingOfThePersonIsLeft() {
        assertNull(volan.kept.refreshToken)
        val traces = listOf(ANNA, REFRESH, "access-") + volan.idTokens
        assertEquals(emptyList<File>(), files().filter { file -> "person" in file.name || traces.any { it in file.readText() } })
    }
}
