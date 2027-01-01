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
 * wrote except a code, a number and the names of fields, and no cause: the message of a cause can hold an address or a body, and end in a log.
 *
 * @param number the number of the request, for whoever is asked for help; null when no answer came
 * @param againHelps whether the same call can work a little later
 * @param fields the names in the contract of the fields that the service refused; empty when it named none
 */
class ApiProblem(
    val code: String,
    val number: String? = null,
    val againHelps: Boolean = false,
    val fields: List<String> = emptyList(),
) : Exception(listOfNotNull(code, number).joinToString(" "))
