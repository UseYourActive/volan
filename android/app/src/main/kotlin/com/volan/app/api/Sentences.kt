package com.volan.app.api

import androidx.annotation.StringRes
import com.volan.app.R

private val SENTENCES =
    mapOf(
        OwnCode.NO_CONNECTION to R.string.problem_no_connection,
        OwnCode.NO_ANSWER_IN_TIME to R.string.problem_no_answer_in_time,
        OwnCode.UNREADABLE_ANSWER to R.string.problem_unreadable_answer,
        // Every service and the gateway
        "NOT_SIGNED_IN" to R.string.problem_not_signed_in,
        "NOT_ALLOWED" to R.string.problem_not_allowed,
        "INVALID_REQUEST" to R.string.problem_invalid_request,
        "TOO_LARGE" to R.string.problem_too_large,
        "TOO_MANY_REQUESTS" to R.string.problem_too_many_requests,
        "UNEXPECTED" to R.string.problem_unexpected,
        "SYSTEM_UNAVAILABLE" to R.string.problem_system_unavailable,
        // garage-v1
        "IDEMPOTENCY_KEY_REUSED" to R.string.problem_idempotency_key_reused,
        "CAR_ARCHIVED" to R.string.problem_car_archived,
        "CAR_NOT_FOUND" to R.string.problem_car_not_found,
        "PHONE_NOT_FOUND" to R.string.problem_phone_not_found,
    )

/** The only place that turns a code into words. */
@get:StringRes
val ApiProblem.sentence: Int
    get() = SENTENCES[code] ?: R.string.problem_unknown
