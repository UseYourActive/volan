package com.volan.app.api

import com.volan.app.generated.garage.v1.apis.CarsApi
import com.volan.app.generated.garage.v1.models.CarDetails
import com.volan.app.generated.garage.v1.models.Fuel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import mockwebserver3.SocketEffect
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.shadows.ShadowLog
import java.io.ByteArrayOutputStream
import java.io.PrintStream
import java.util.UUID
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
class CallsTest {
    private val server = MockWebServer()
    private lateinit var calls: Calls

    @Before
    fun startTheServer() {
        server.start()
        calls = Calls(server.url("/").toString()) { TOKEN }
    }

    @After
    fun stopTheServer() = server.close()

    @Test
    fun theTokenIsSentWithACall() {
        answer(200, """{"cars":[]}""")
        assertEquals(0, cars().size)
        val asked = server.takeRequest()
        assertEquals("Bearer $TOKEN", asked.headers["Authorization"])
        assertEquals("/garage/v1/cars", asked.url.encodedPath)
    }

    @Test
    fun withoutATokenNoneIsSent() {
        calls = Calls(server.url("/").toString()) { null }
        answer(200, """{"cars":[]}""")
        cars()
        assertNull(server.takeRequest().headers["Authorization"])
    }

    /** Takes the real 15 seconds, because the library has limits of its own that would end a call earlier. */
    @Test
    fun anAnswerHasFifteenSeconds() {
        server.dispatcher =
            object : Dispatcher() {
                override fun dispatch(request: RecordedRequest): MockResponse {
                    val seconds = if (request.url.queryParameter("archived") == "true") 17L else 12L
                    return json(200, """{"cars":[]}""").newBuilder().headersDelay(seconds, TimeUnit.SECONDS).build()
                }
            }
        runBlocking(Dispatchers.Default) {
            val inTime = async { calls.ask(::CarsApi) { listCars(archived = false) } }
            val tooLate = async { problem { calls.ask(::CarsApi) { listCars(archived = true) } } }
            assertEquals(0, inTime.await().cars.size)
            assertProblem(tooLate.await(), "NO_ANSWER_IN_TIME", null, againHelps = true)
        }
    }

    @Test
    fun withoutAConnectionItSaysSo() {
        server.close()
        assertProblem(problem { cars() }, "NO_CONNECTION", null, againHelps = true)
    }

    @Test
    fun aRefusalKeepsTheCodeAndTheNumberOfTheService() {
        refuse(401, "NOT_SIGNED_IN")
        assertProblem(problem { cars() }, "NOT_SIGNED_IN", NUMBER, againHelps = false)
        refuse(404, "CAR_NOT_FOUND")
        assertProblem(problem { car() }, "CAR_NOT_FOUND", NUMBER, againHelps = false)
        refuse(409, "CAR_ARCHIVED")
        assertProblem(problem { car() }, "CAR_ARCHIVED", NUMBER, againHelps = false)
        refuse(500, "UNEXPECTED")
        assertProblem(problem { cars() }, "UNEXPECTED", NUMBER, againHelps = true)
    }

    @Test
    fun aRefusalOfSomethingInBetweenGetsItsCodeFromTheStatus() {
        val expected =
            mapOf(401 to "NOT_SIGNED_IN", 403 to "NOT_ALLOWED", 404 to "UNKNOWN", 429 to "TOO_MANY_REQUESTS", 502 to "SYSTEM_UNAVAILABLE")
        for ((status, code) in expected) {
            server.enqueue(page(status))
            assertProblem(problem { cars() }, code, NUMBER, againHelps = status in setOf(429, 502))
        }
    }

    @Test
    fun aRefusedCallIsNotSentAgainByItself() {
        val refusals = listOf(page(408), page(503), page(503).newBuilder().addHeader("Retry-After", "0").build())
        for ((before, refusal) in refusals.withIndex()) {
            server.enqueue(refusal)
            problem { cars() }
            assertEquals("${refusal.status} ${refusal.headers}", before + 1, server.requestCount)
        }
    }

    @Test
    fun anAnswerThatDoesNotFitIsAProblemOfItsOwn() {
        val unfit =
            listOf(
                page(200), // for example the sign-in of a hotel
                page(302).newBuilder().addHeader("Location", server.url("/elsewhere")).build(),
                json(200, "this is no JSON"),
                json(200, ""),
                json(200, """{"cars":[{"carId":"no-id","name":"Van","createdAt":"2026-01-01T00:00:00Z"}]}"""),
                json(200, """{"cars":[{"carId":"$CAR","name":"Van","createdAt":"yesterday"}]}"""),
            )
        for (answer in unfit) {
            server.enqueue(answer)
            assertProblem(problem { cars() }, "UNREADABLE_ANSWER", NUMBER, againHelps = true)
        }
    }

    @Test
    fun aTextOfTheServerIsNeverTakenForACodeOrANumber() {
        val said = """{"title":"No","status":409,"code":"Sorry, no.","requestId":"call us, please"}"""
        server.enqueue(MockResponse(409, body = said))
        val problem = problem { car() }
        assertProblem(problem, "UNKNOWN", null, againHelps = false)
        assertNull(problem.cause)
    }

    @Test
    fun aSecondTryAfterALostAnswerSendsTheSameKeyAndANewEntryAnother() {
        val entry = NewEntry()
        server.enqueue(MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build())
        assertProblem(problem { add(entry) }, "NO_CONNECTION", null, againHelps = true)
        repeat(2) { answer(201, CAR_JSON) }
        add(entry)
        add(NewEntry())
        val (first, second, other) = List(3) { server.takeRequest().headers["Idempotency-Key"]!! }
        assertEquals(entry.key, first)
        assertEquals(first, second)
        assertNotEquals(first, other)
    }

    @Test
    fun anEmptyFieldIsLeftOut() {
        answer(201, CAR_JSON)
        add(NewEntry())
        assertEquals("""{"name":"Van","fuel":"DIESEL"}""", server.takeRequest().body!!.utf8())
    }

    @Test
    fun whatTheContractDoesNotKnowDoesNotStopTheApp() {
        val car = CAR_JSON.replace("DIESEL", "HYDROGEN").replace("{", """{"wheels":{"count":4},""")
        answer(200, """{"cars":[$car,$CAR_JSON],"somethingNew":[1]}""")
        assertEquals(listOf(Fuel.unknown_default_open_api, Fuel.DIESEL), cars().map { it.fuel })
    }

    @Test
    fun anAnswerWithoutContentIsFine() {
        server.enqueue(MockResponse(204))
        runBlocking { calls.ask(::CarsApi) { restoreCar(CAR) } }
        assertEquals("DELETE", server.takeRequest().method)
    }

    @Test
    fun theLogSaysNothingAboutARefusedCall() {
        val printed = ByteArrayOutputStream()
        val (out, err) = System.out to System.err
        val everything = PrintStream(printed, true)
        ShadowLog.stream = everything
        System.setOut(everything)
        System.setErr(everything)
        val problem =
            try {
                android.util.Log.i("test", "the log is read")
                refuse(409, "CAR_ARCHIVED")
                problem { car() }.also { android.util.Log.w("test", "as a page might write it", it) }
            } finally {
                System.setOut(out)
                System.setErr(err)
                ShadowLog.stream = null
            }
        assertEquals("CAR_ARCHIVED", problem.code)
        val log =
            printed.toString() + ShadowLog.getLogs().joinToString("\n") { "${it.tag} ${it.msg} ${it.throwable?.stackTraceToString()}" }
        assertTrue("the log is read" in log && "CAR_ARCHIVED" in log)
        for (secret in listOf(TOKEN, DETAIL, CAR.toString())) assertFalse("The log holds $secret", secret in log)
    }

    private fun cars() = runBlocking { calls.ask(::CarsApi) { listCars() } }.cars

    private fun car() = runBlocking { calls.ask(::CarsApi) { getCar(CAR) } }

    private fun add(entry: NewEntry) =
        runBlocking { calls.ask(::CarsApi) { addCar(entry.key, CarDetails(name = "Van", fuel = Fuel.DIESEL)) } }

    private inline fun problem(call: () -> Unit): ApiProblem {
        try {
            call()
        } catch (e: ApiProblem) {
            return e
        }
        throw AssertionError("The call worked")
    }

    private fun assertProblem(
        problem: ApiProblem,
        code: String,
        number: String?,
        againHelps: Boolean,
    ) = assertEquals(Triple(code, number, againHelps), Triple(problem.code, problem.number, problem.againHelps))

    private fun answer(
        status: Int,
        body: String,
    ) = server.enqueue(json(status, body))

    private fun refuse(
        status: Int,
        code: String,
    ) {
        val body = """{"title":"No","status":$status,"code":"$code","detail":"$DETAIL","requestId":"$NUMBER"}"""
        server.enqueue(
            MockResponse
                .Builder()
                .code(status)
                .addHeader("Content-Type", "application/problem+json")
                .body(body)
                .build(),
        )
    }

    private fun json(
        status: Int,
        body: String,
    ) = answerOf(status, "application/json", body)

    private fun page(status: Int) = answerOf(status, "text/html", "<html>Welcome</html>")

    private fun answerOf(
        status: Int,
        type: String,
        body: String,
    ) = MockResponse
        .Builder()
        .code(status)
        .addHeader("Content-Type", type)
        .addHeader("X-Request-Id", NUMBER)
        .body(body)
        .build()

    private companion object {
        const val TOKEN = "made-up-token"
        const val NUMBER = "made-up-number-1"
        const val DETAIL = "Words of the server"
        val CAR: UUID = UUID.fromString("00000000-0000-4000-8000-000000000001")
        val CAR_JSON = """{"carId":"$CAR","name":"Van","fuel":"DIESEL","createdAt":"2026-01-01T00:00:00Z"}"""
    }
}
