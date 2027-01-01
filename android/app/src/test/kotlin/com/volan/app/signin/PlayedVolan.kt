package com.volan.app.signin

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInfo
import android.content.pm.Signature
import android.os.Looper
import androidx.core.net.toUri
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import org.junit.Assert.assertTrue
import org.junit.rules.ExternalResource
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import java.time.Duration
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import javax.crypto.spec.SecretKeySpec

private const val PATIENCE_MS = 10_000L

/** Plays a Volan and its sign-in, and a phone with a browser. The answers can be changed by a test. */
class PlayedVolan : ExternalResource() {
    private val server = MockWebServer()
    private val given = CopyOnWriteArrayList<Map<String, String>>()
    val context: Context get() = RuntimeEnvironment.getApplication()
    val address get() = "http://127.0.0.1:${server.port}"
    val kept by lazy { Kept(context) { SecretKeySpec(ByteArray(32) { 7 }, "AES") } }

    /** Every ID token that was given. */
    val idTokens = CopyOnWriteArrayList<String>()

    /** What was sent to the token address, the oldest first. */
    val asked: List<Map<String, String>> get() = given

    /** What was sent to the address that takes a refresh token back, the oldest first. */
    val revoked = CopyOnWriteArrayList<Map<String, String>>()

    @Volatile
    var config: () -> MockResponse = { json("""{"signIn":{"authority":"$address/login","clientId":"web"}}""") }

    @Volatile
    var metadata: () -> String = { addresses() }

    @Volatile
    var token: (Map<String, String>) -> MockResponse = { tokens() }

    @Volatile
    var revoke: () -> MockResponse = { MockResponse(200) }

    override fun before() {
        server.dispatcher =
            object : Dispatcher() {
                override fun dispatch(request: RecordedRequest) =
                    when (request.url.encodedPath) {
                        "/app/config.json" -> {
                            config()
                        }

                        "/login/.well-known/openid-configuration" -> {
                            json(metadata())
                        }

                        "/login/token" -> {
                            token(formOf(request).also(given::add))
                        }

                        "/login/revoke" -> {
                            check(request.method == "POST" && request.url.query == null) { "The token belongs into the body of a POST" }
                            revoked += formOf(request)
                            revoke()
                        }

                        else -> {
                            MockResponse(404)
                        }
                    }
            }
        server.start()
    }

    override fun after() = server.close()

    fun switchOff() = server.close()

    fun signIn(
        provider: Provider = Provider(context),
        now: () -> Duration = { Duration.ZERO },
    ) = SignIn(kept, Servers { true }, provider, now).apply { start() }

    fun json(
        body: String,
        status: Int = 200,
    ) = MockResponse
        .Builder()
        .code(status)
        .addHeader("Content-Type", "application/json")
        .body(body)
        .build()

    fun addresses(
        signOut: Boolean = true,
        revoke: Boolean = true,
    ) = """{"issuer":"$address/login","authorization_endpoint":"$address/login/authorize","token_endpoint":"$address/login/token",""" +
        (if (signOut) """"end_session_endpoint":"$address/login/sign-out",""" else "") +
        (if (revoke) """"revocation_endpoint":"$address/login/revoke",""" else "") +
        """"jwks_uri":"$address/login/keys","response_types_supported":["code"],"subject_types_supported":["public"],""" +
        """"id_token_signing_alg_values_supported":["RS256"]}"""

    fun tokens(
        number: Int = given.size,
        lasts: Int = 3600,
        nonce: String? = null,
    ): MockResponse {
        val now = System.currentTimeMillis() / 1000
        val said = nonce?.let { ""","nonce":"$it"""" }.orEmpty()
        val claims = """{"iss":"$address/login","aud":"android","sub":"anna","name":"$ANNA","iat":$now,"exp":${now + 3600}$said}"""
        val id =
            listOf("""{"alg":"RS256"}""", claims, "x").joinToString(".") {
                Base64.getUrlEncoder().withoutPadding().encodeToString(it.toByteArray())
            }
        idTokens += id
        return json(
            """{"token_type":"Bearer","expires_in":$lasts,"access_token":"access-$number","refresh_token":"$REFRESH-$number","id_token":"$id"}""",
        )
    }

    fun installBrowser() {
        val packages = shadowOf(context.packageManager)
        packages.installPackage(
            PackageInfo().apply {
                packageName = BROWSER.packageName
                @Suppress("DEPRECATION") // AppAuth still asks for it
                signatures = arrayOf(Signature("00"))
            },
        )
        packages.addActivityIfNotPresent(BROWSER)
        packages.addIntentFilterForActivity(
            BROWSER,
            IntentFilter(Intent.ACTION_VIEW).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
                addCategory(Intent.CATEGORY_DEFAULT)
                addDataScheme("http")
                addDataScheme("https")
            },
        )
    }

    private fun formOf(request: RecordedRequest) =
        "x:/?${request.body!!.utf8()}".toUri().let { form -> form.queryParameterNames.associateWith { form.getQueryParameter(it)!! } }

    companion object {
        const val ANNA = "Anna Schmidt"
        const val REFRESH = "made-up-refresh-token"
        private val BROWSER = ComponentName("com.example.browser", "com.example.browser.Page")

        /** Lets the main thread do what waits for it, such as an answer that came late. [waitUntil] does not when it is so at once. */
        fun letAnswersArrive() =
            repeat(20) {
                Thread.sleep(10)
                shadowOf(Looper.getMainLooper()).idle()
            }

        /** Lets the main thread work until something is so. */
        fun waitUntil(
            what: String,
            isSo: () -> Boolean,
        ) {
            val end = System.nanoTime() + PATIENCE_MS * 1_000_000
            var so = isSo()
            while (!so && System.nanoTime() < end) {
                shadowOf(Looper.getMainLooper()).idle()
                Thread.yield()
                so = isSo()
            }
            assertTrue("Not so after $PATIENCE_MS ms: $what", so)
        }
    }
}
