package com.volan.app.signin

import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import net.openid.appauth.AuthorizationServiceConfiguration
import net.openid.appauth.AuthorizationServiceDiscovery
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.io.InterruptedIOException
import java.net.HttpURLConnection.HTTP_OK
import java.time.Duration

private const val HTTP_SERVER_FAULT = 500
private const val REVOCATION = "revocation_endpoint"

/** Why an address cannot be used. The page has a sentence for each. */
enum class AddressFault { EMPTY, NO_ADDRESS, NOT_SAFE, NO_VOLAN }

class WrongAddress(
    val fault: AddressFault,
) : Exception(fault.name)

/**
 * Where the sign-in of a Volan is.
 *
 * @param revocation takes a refresh token back; null when the sign-in cannot. The library has no field for it
 * @param provider leads straight to one way to sign in, as in the web client
 */
class SignInPlace(
    val addresses: AuthorizationServiceConfiguration,
    val revocation: HttpUrl?,
    val provider: String?,
)

/**
 * Finds the sign-in of a Volan by its address.
 *
 * @param httpAllowed whether this build may call a host without encryption
 */
class Servers(
    private val httpAllowed: (host: String) -> Boolean,
) {
    private val client =
        OkHttpClient
            .Builder()
            .callTimeout(Duration.ofSeconds(15))
            .followRedirects(false) // it would be the page of a network that asks for its own sign-in
            .build()

    /** The address without what stands behind the host, because people copy it from the browser: `https://volan.example/app/`. */
    fun addressFrom(typed: String): String {
        val text = typed.trim()
        if (text.isEmpty()) throw WrongAddress(AddressFault.EMPTY)
        val url = text.toHttpUrlOrNull() ?: throw WrongAddress(AddressFault.NO_ADDRESS)
        if (!isSafe(url)) throw WrongAddress(AddressFault.NOT_SAFE)
        return HttpUrl
            .Builder()
            .scheme(url.scheme)
            .host(url.host)
            .port(url.port)
            .build()
            .toString()
            .removeSuffix("/")
    }

    /** Asks the server where people sign in. Throws a [WrongAddress] when no Volan is there, or an [ApiProblem]. */
    suspend fun find(address: String): SignInPlace =
        withContext(Dispatchers.IO) {
            try {
                val signIn = read("$address/app/config.json").getJSONObject("signIn")
                val authority = signIn.getString("authority").removeSuffix("/")
                val metadata = signIn.optJSONObject("metadata") ?: read("$authority/.well-known/openid-configuration")
                val revocation = if (metadata.has(REVOCATION)) addressIn(metadata.getString(REVOCATION)) else null
                SignInPlace(addressesIn(metadata), revocation, signIn.optString("provider").ifEmpty { null })
            } catch (_: InterruptedIOException) {
                throw ApiProblem(OwnCode.NO_ANSWER_IN_TIME, againHelps = true)
            } catch (_: IOException) {
                throw ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
            } catch (_: JSONException) {
                throw WrongAddress(AddressFault.NO_VOLAN)
            }
        }

    private fun addressesIn(metadata: JSONObject): AuthorizationServiceConfiguration {
        for (name in listOf("authorization_endpoint", "token_endpoint", "end_session_endpoint")) {
            if (metadata.has(name)) addressIn(metadata.getString(name))
        }
        return try {
            AuthorizationServiceConfiguration(AuthorizationServiceDiscovery(metadata))
        } catch (_: AuthorizationServiceDiscovery.MissingArgumentException) {
            throw WrongAddress(AddressFault.NO_VOLAN)
        }
    }

    private fun read(address: String): JSONObject =
        client.newCall(Request.Builder().url(addressIn(address)).build()).execute().use {
            if (it.code >= HTTP_SERVER_FAULT) throw ApiProblem("SYSTEM_UNAVAILABLE", againHelps = true)
            if (it.code != HTTP_OK) throw WrongAddress(AddressFault.NO_VOLAN)
            JSONObject(it.body.string())
        }

    /** The release must not be led to a sign-in without encryption either. */
    private fun addressIn(text: String) = text.toHttpUrlOrNull()?.takeIf(::isSafe) ?: throw WrongAddress(AddressFault.NO_VOLAN)

    private fun isSafe(url: HttpUrl) = url.isHttps || httpAllowed(url.host)
}
