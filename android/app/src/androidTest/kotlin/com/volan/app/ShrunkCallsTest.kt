package com.volan.app

import android.content.Intent
import android.os.ParcelFileDescriptor
import android.util.Log
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.InetAddress
import java.net.ServerSocket
import kotlin.concurrent.thread

/** Makes a call with the shrunk app: what shrinking removed is noticed only when an answer is really read. */
class ShrunkCallsTest {
    private val phone = InstrumentationRegistry.getInstrumentation()

    @Test
    fun theShrunkAppReadsAnAnswer() {
        val car = """{"carId":"$CAR","name":"Van","fuel":"DIESEL","year":2015,"createdAt":"2026-01-01T00:00:00Z","new":[{}]}"""
        call("200 OK", "application/json", car)
        phone.assertShows("Van, DIESEL, 2015, 2026-01-01T00:00Z")
    }

    @Test
    fun theLogOfThePhoneSaysNothingAboutARefusedCall() {
        val refusal = """{"title":"No","status":404,"code":"CAR_NOT_FOUND","detail":"$DETAIL","requestId":"made-up-1"}"""
        val asked = call("404 Not Found", "application/problem+json", refusal)
        phone.assertShows("This car does not exist. made-up-1")
        assertTrue("The token was not sent", "Authorization: Bearer $TOKEN" in asked())

        Log.i("ShrunkCallsTest", MARK)
        val log = phone.uiAutomation.executeShellCommand("logcat -d -b all")
        val lines = ParcelFileDescriptor.AutoCloseInputStream(log).bufferedReader().use { it.readLines() }
        assertTrue("The log was not read", lines.any { MARK in it })
        for (secret in listOf(TOKEN, DETAIL, CAR)) {
            assertFalse("The log of the phone holds \"$secret\"", lines.any { secret in it })
        }
    }

    /** Plays the server for one call. MockWebServer would need parts of OkHttp that shrinking removes from the app. */
    private fun call(
        status: String,
        type: String,
        body: String,
    ): () -> String {
        val server = ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))
        var asked = ""
        val playing =
            thread {
                server.use {
                    it.accept().use { caller ->
                        asked =
                            caller.getInputStream().bufferedReader().let { r ->
                                generateSequence { r.readLine()?.ifEmpty { null } }.joinToString("\n")
                            }
                        val head = "HTTP/1.1 $status\r\nContent-Type: $type\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n"
                        caller.getOutputStream().write((head + body).toByteArray())
                    }
                }
            }
        val app = phone.targetContext
        phone.startActivitySync(
            Intent()
                .setClassName(app, "com.volan.app.TryCallsActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                .putExtra("address", "http://127.0.0.1:${server.localPort}")
                .putExtra("token", TOKEN)
                .putExtra("car", CAR),
        )
        return {
            playing.join()
            asked
        }
    }

    private companion object {
        const val TOKEN = "made-up-token-for-the-log"
        const val DETAIL = "made-up words of the server"
        const val CAR = "00000000-0000-4000-8000-000000000001"
        const val MARK = "the log was read up to here"
    }
}
