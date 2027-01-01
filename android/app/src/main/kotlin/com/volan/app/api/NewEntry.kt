package com.volan.app.api

import java.util.UUID

/**
 * Something a person adds, for calls with an `Idempotency-Key`. Keep it as long as the person sends the same: after a lost answer
 * the second try sends the same [key], and the service does not add it twice. Another content needs another key, or the service
 * refuses it. A form gets both from `Draft.sending`.
 *
 * @param key only handed in to bring back an entry, for example after Android ended the app in the background
 */
class NewEntry(
    val key: String = UUID.randomUUID().toString(),
)
