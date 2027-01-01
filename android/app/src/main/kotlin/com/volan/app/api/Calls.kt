package com.volan.app.api

import com.volan.app.generated.garage.v1.infrastructure.ApiClient
import com.volan.app.generated.garage.v1.infrastructure.ClientError
import com.volan.app.generated.garage.v1.infrastructure.ClientException
import com.volan.app.generated.garage.v1.infrastructure.Serializer
import com.volan.app.generated.garage.v1.infrastructure.ServerError
import com.volan.app.generated.garage.v1.infrastructure.ServerException
import com.volan.app.generated.garage.v1.models.Problem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Call
import okhttp3.OkHttpClient
import java.io.IOException
import java.io.InterruptedIOException
import java.net.HttpURLConnection.HTTP_CLIENT_TIMEOUT
import java.net.HttpURLConnection.HTTP_FORBIDDEN
import java.net.HttpURLConnection.HTTP_UNAUTHORIZED
import java.net.HttpURLConnection.HTTP_UNAVAILABLE
import java.time.Duration

private val PATIENCE = Duration.ofSeconds(15)
private const val HTTP_TOO_MANY_REQUESTS = 429
private const val HTTP_SERVER_FAULT = 500

/** What a code, a number and the name of a field look like. Anything else is a text of the server and goes no further. */
private val CODE = Regex("[A-Z][A-Z0-9_]{0,63}")
private val NUMBER = Regex("[A-Za-z0-9._-]{1,64}")
private val FIELD = Regex("[a-z][A-Za-z0-9]{0,39}")

/** The generated code has one reader for the whole app, and it can be set only before the first call. */
private val json by lazy {
    Serializer.kotlinxSerializationJsonConfiguration = {
        isLenient = false
        explicitNulls = false // an empty field is left out, as the contract says it
    }
    Serializer.kotlinxSerializationJson
}

/**
 * The only way to the services. Addresses, questions and answers are generated from the contracts:
 * `calls.ask(::CarsApi) { listCars() }`. It writes nothing into the log.
 *
 * @param address of the server, for example `https://volan.example`
 * @param token asked before every call; null calls without one
 */
class Calls(
    private val address: String,
    private val token: suspend () -> String?,
) {
    // One limit for the whole call. The three others would end it after 10 seconds of silence
    private val client =
        OkHttpClient
            .Builder()
            .callTimeout(PATIENCE)
            .connectTimeout(Duration.ZERO)
            .readTimeout(Duration.ZERO)
            .writeTimeout(Duration.ZERO)
            .followRedirects(false) // no contract has one; it would be the page of a network that asks for its own sign-in
            .addNetworkInterceptor {
                // The library sends a call again after a 503 with `Retry-After: 0`, and after a 408 that asks for no wait
                val answer = it.proceed(it.request())
                val repeated = answer.code == HTTP_CLIENT_TIMEOUT || answer.code == HTTP_UNAVAILABLE
                if (repeated) answer.newBuilder().header("Retry-After", "1").build() else answer
            }.build()

    /** The answer, or an [ApiProblem]. */
    suspend fun <A : ApiClient, T> ask(
        api: (String, Call.Factory) -> A,
        call: A.() -> T,
    ): T {
        val token = token()
        return withContext(Dispatchers.IO) {
            json // set up before the generated code reads or writes
            var number: String? = null
            val client =
                client
                    .newBuilder()
                    .addInterceptor {
                        it.proceed(it.request()).also { r ->
                            number = r.header("X-Request-Id")
                        }
                    }.build()
            val ready = api(address, client).apply { accessTokenProvider = { token } }
            try {
                ready.call()
            } catch (_: InterruptedIOException) {
                throw ApiProblem(OwnCode.NO_ANSWER_IN_TIME, againHelps = true)
            } catch (_: IOException) {
                throw ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
            } catch (e: ClientException) {
                throw refused(e.statusCode, (e.response as? ClientError<*>)?.body, number)
            } catch (e: ServerException) {
                throw refused(e.statusCode, (e.response as? ServerError<*>)?.body, number)
            } catch (_: RuntimeException) {
                // The generated code throws another one for each way in which an answer does not fit
                throw ApiProblem(OwnCode.UNREADABLE_ANSWER, number.fitting(NUMBER), againHelps = true)
            }
        }
    }

    private fun refused(
        status: Int,
        body: Any?,
        number: String?,
    ): ApiProblem {
        val said = runCatching { json.decodeFromString<Problem>(body as String) }.getOrNull()
        return ApiProblem(
            code = said?.code.fitting(CODE) ?: codeOf(status),
            number = said?.requestId.fitting(NUMBER) ?: number.fitting(NUMBER),
            againHelps = status == HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_FAULT,
            fields = said?.errors.orEmpty().mapNotNull { it.`field`.fitting(FIELD) },
        )
    }

    /** For an answer that does not come from a service, for example of something in between. */
    private fun codeOf(status: Int) =
        when {
            status == HTTP_UNAUTHORIZED -> "NOT_SIGNED_IN"
            status == HTTP_FORBIDDEN -> "NOT_ALLOWED"
            status == HTTP_TOO_MANY_REQUESTS -> "TOO_MANY_REQUESTS"
            status >= HTTP_SERVER_FAULT -> "SYSTEM_UNAVAILABLE"
            else -> OwnCode.UNKNOWN
        }

    private fun String?.fitting(form: Regex) = this?.takeIf(form::matches)
}
