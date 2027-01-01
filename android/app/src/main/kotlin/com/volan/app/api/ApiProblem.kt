package com.volan.app.api

/** What the app itself finds wrong. Every other code comes from the service. */
object OwnCode {
    const val NO_CONNECTION = "NO_CONNECTION"
    const val NO_ANSWER_IN_TIME = "NO_ANSWER_IN_TIME"
    const val UNREADABLE_ANSWER = "UNREADABLE_ANSWER"
    const val UNKNOWN = "UNKNOWN"
}

/**
 * Why a call did not work, the same form for every call. [sentence] turns the code into words. It holds nothing the server
 * wrote except a code and a number, and no cause: the message of a cause can hold an address or a body, and end in a log.
 *
 * @param number the number of the request, for whoever is asked for help; null when no answer came
 * @param againHelps whether the same call can work a little later
 */
class ApiProblem(
    val code: String,
    val number: String? = null,
    val againHelps: Boolean = false,
) : Exception(listOfNotNull(code, number).joinToString(" "))

/** The answer of a [call], or its [ApiProblem]. Everything else goes on, such as the end of a coroutine. */
suspend fun <T> tried(call: suspend () -> T): Result<T> =
    try {
        Result.success(call())
    } catch (e: ApiProblem) {
        Result.failure(e)
    }
