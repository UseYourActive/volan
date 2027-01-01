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
        "CAR_NOT_YOURS" to R.string.problem_car_not_yours,
        "PHONE_NOT_FOUND" to R.string.problem_phone_not_found,
        "PAPER_NOT_FOUND" to R.string.problem_paper_not_found,
        "PAPER_ENDS_BEFORE_IT_BEGINS" to R.string.problem_paper_ends_before_it_begins,
        "FAILED_INSPECTION_ENDS_THE_SAME_DAY" to R.string.problem_failed_inspection_ends_the_same_day,
        "PAYMENT_NOT_FOUND" to R.string.problem_payment_not_found,
        "PAYMENT_OUTSIDE_THE_PAPER" to R.string.problem_payment_outside_the_paper,
        "PAPER_KIND_IS_FIXED" to R.string.problem_paper_kind_is_fixed,
        "REMINDER_NOT_FOUND" to R.string.problem_reminder_not_found,
        "FILL_NOT_FOUND" to R.string.problem_fill_not_found,
        "FUEL_MISSING" to R.string.problem_fuel_missing,
        "ODOMETER_DOES_NOT_FIT" to R.string.problem_odometer_does_not_fit,
        "IMPORT_CHECK_OUTDATED" to R.string.problem_import_check_outdated,
        "EXPENSE_NOT_FOUND" to R.string.problem_expense_not_found,
        "ATTACHMENT_NOT_FOUND" to R.string.problem_attachment_not_found,
        "PHOTO_NOT_FOUND" to R.string.problem_photo_not_found,
        "FILE_KIND_NOT_ALLOWED" to R.string.problem_file_kind_not_allowed,
        "TOO_MANY_ATTACHMENTS" to R.string.problem_too_many_attachments,
        "ALREADY_SHARED" to R.string.problem_already_shared,
        "CAR_IS_YOURS" to R.string.problem_car_is_yours,
        "SHARE_CODE_NOT_FOUND" to R.string.problem_share_code_not_found,
        "SHARE_NOT_FOUND" to R.string.problem_share_not_found,
        "TOO_MANY_SHARES" to R.string.problem_too_many_shares,
        "MAKE_NOT_FOUND" to R.string.problem_make_not_found,
        "MAKE_NOT_IN_LIST" to R.string.problem_make_not_in_list,
        "MODEL_NOT_OF_MAKE" to R.string.problem_model_not_of_make,
    )

/** The only place that turns a code into words. */
@get:StringRes
val ApiProblem.sentence: Int
    get() = SENTENCES[code] ?: R.string.problem_unknown
