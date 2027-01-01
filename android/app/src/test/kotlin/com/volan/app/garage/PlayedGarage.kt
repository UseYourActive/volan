package com.volan.app.garage

import com.volan.app.api.Calls
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import mockwebserver3.SocketEffect
import org.junit.rules.ExternalResource
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Plays the service with the cars and papers of one person, and a clock that a test moves. */
class PlayedGarage : ExternalResource() {
    class PlayedCar(
        val number: Int,
        val name: String = "Car $number",
        val more: String = "",
    )

    class PlayedPaper(
        val car: PlayedCar,
        val kind: String,
        val until: LocalDate,
        /** The days of the parts that are not paid. */
        val parts: List<LocalDate> = emptyList(),
    )

    private val server = MockWebServer()

    @Volatile
    var cars = listOf<PlayedCar>()

    /** Those of the [cars] that are not in the list. */
    val archived = CopyOnWriteArrayList<Int>()

    /** Everything that should change something: method, path, `Idempotency-Key` and body. */
    val changes = CopyOnWriteArrayList<List<String>>()

    /** Every change is done, but its answer gets lost. */
    @Volatile
    var lost = false

    /** The refusal of every change: the status and its body. */
    @Volatile
    var refusal: Pair<Int, String>? = null
    private val added = ConcurrentHashMap<String, Pair<String, PlayedCar>>()

    @Volatile
    var papers = listOf<PlayedPaper>()

    /** The status with which a path that contains the key fails, or [NO_ANSWER]. */
    val failing = ConcurrentHashMap<String, Int>()

    /** An answer for a path that contains the key waits for its latch. */
    val held = ConcurrentHashMap<String, CountDownLatch>()
    val asked = CopyOnWriteArrayList<String>()

    var time: Instant = Instant.parse("2026-12-31T10:00:00Z")
    var sinceStart: Duration = Duration.ofHours(1)
    val clock =
        object : Clock() {
            override fun getZone(): ZoneId = ZoneOffset.UTC

            override fun withZone(zone: ZoneId) = this

            override fun instant() = time
        }

    override fun before() {
        server.dispatcher =
            object : Dispatcher() {
                override fun dispatch(request: RecordedRequest): MockResponse {
                    val target = request.target
                    asked += target
                    val answer = answerTo(request)
                    held.entries
                        .find { it.key in target }
                        ?.value
                        ?.await(20, TimeUnit.SECONDS)
                    return answer
                }
            }
        server.start()
    }

    override fun after() {
        held.values.forEach { it.countDown() }
        server.close()
    }

    fun switchOff() = server.close()

    fun garage(kept: KeptGarage) = Garage(kept, { Calls("http://127.0.0.1:${server.port}") { "token" } }, clock) { sinceStart }

    private fun answerTo(request: RecordedRequest): MockResponse {
        failing.entries.find { it.key in request.target }?.let {
            return if (it.value == NO_ANSWER) noAnswer() else json("""{"title":"No","status":${it.value},"code":"UNEXPECTED"}""", it.value)
        }
        val path = request.url.encodedPath
        if (request.method != "GET") return changed(request, path)
        return when {
            path == "/garage/v1/cars" -> {
                val from = request.url.queryParameter("after")?.toInt() ?: 0
                val size = request.url.queryParameter("size")!!.toInt()
                val wanted = request.url.queryParameter("archived") == "true"
                val cars = cars.filter { (it.number in archived) == wanted }
                val next = if (from + size < cars.size) ""","nextAfter":${from + size}""" else ""
                json("""{"cars":[${cars.drop(from).take(size).joinToString { jsonOf(it) }}]$next}""")
            }

            path == "/garage/v1/deadlines" -> {
                val entries =
                    papers.flatMapIndexed { i, paper ->
                        val deadlines = paper.parts.map { it to "PAYMENT" } + (paper.until to "END")
                        deadlines.map { (dueOn, reason) ->
                            // The days left are wrong on purpose: the app counts them itself
                            """{"carId":"${idOf(paper.car.number)}","carName":"${paper.car.name}","paperId":"${idOf(1000 + i)}",""" +
                                """"kind":"${paper.kind}","validUntil":"${paper.until}","dueOn":"$dueOn","reason":"$reason","daysLeft":77}"""
                        }
                    }
                val inUse =
                    cars.filter { it.number !in archived }.joinToString {
                        """{"carId":"${idOf(
                            it.number,
                        )}","name":"${it.name}","missing":[]}"""
                    }
                json("""{"papers":[${entries.joinToString()}],"cars":[$inUse]}""")
            }

            path == "/garage/v1/makes" -> {
                json("""{"makes":[$AUDI,{"key":"skoda","name":"Škoda","searchNames":["Шкода"]},$TOYOTA]}""")
            }

            path.startsWith("/garage/v1/makes/") -> {
                val models = if ("audi" in path) listOf("A4", "A4 Allroad", "A6") else listOf("Corolla", "Yaris")
                json("""{"models":[${models.joinToString { """{"key":"${it.lowercase()}","name":"$it","searchNames":[]}""" }}]}""")
            }

            else -> {
                cars.find { path.endsWith(idOf(it.number)) }?.let { json(jsonOf(it)) }
                    ?: json("""{"title":"No","status":404,"code":"CAR_NOT_FOUND"}""", 404)
            }
        }
    }

    private fun changed(
        request: RecordedRequest,
        path: String,
    ): MockResponse {
        val body = request.body?.utf8().orEmpty()
        val key = request.headers["Idempotency-Key"].orEmpty()
        changes += listOf(request.method, path, key, body)
        refusal?.let { (status, said) -> return json(said, status) }
        val car = cars.find { idOf(it.number) in path }
        val answer =
            when {
                path == "/garage/v1/cars" -> {
                    val (before, new) =
                        added.getOrPut(key) { (body to carOf(500 + added.size, body)).also { cars = listOf(it.second) + cars } }
                    if (before == body) json(jsonOf(new), 201) else refused("IDEMPOTENCY_KEY_REUSED", 409)
                }

                car == null -> {
                    refused("CAR_NOT_FOUND", 404)
                }

                path.endsWith("/archive") -> {
                    if (request.method == "PUT") archived.addIfAbsent(car.number) else archived.remove(car.number)
                    if (request.method == "PUT") json(jsonOf(car)) else json("", 204)
                }

                car.number in archived -> {
                    refused("CAR_ARCHIVED", 409)
                }

                else -> {
                    val now = carOf(car.number, body)
                    cars = cars.map { if (it == car) now else it }
                    json(jsonOf(now))
                }
            }
        return if (lost) noAnswer() else answer
    }

    private fun noAnswer() = MockResponse.Builder().onResponseStart(SocketEffect.CloseSocket()).build()

    /** As the service keeps what was sent: a key also gets its name. */
    private fun carOf(
        number: Int,
        body: String,
    ): PlayedCar {
        val sent = Json.parseToJsonElement(body).jsonObject
        val names = mapOf("makeKey" to "make", "modelKey" to "model")
        val more =
            sent.entries.filter { it.key != "name" }.flatMap { (field, value) ->
                val name = names[field]?.let { ""","$it":"${value.jsonPrimitive.content.replaceFirstChar(Char::uppercase)}"""" }
                listOfNotNull(""","$field":$value""", name)
            }
        return PlayedCar(number, sent.getValue("name").jsonPrimitive.content, more.joinToString(""))
    }

    private fun refused(
        code: String,
        status: Int,
    ) = json("""{"title":"No","status":$status,"code":"$code"}""", status)

    private fun jsonOf(car: PlayedCar) =
        """{"carId":"${idOf(car.number)}","name":"${car.name}","createdAt":"2026-12-01T10:00:00Z"${car.more}""" +
            (if (car.number in archived) ""","archivedAt":"2026-12-31T10:00:00Z"}""" else "}")

    private fun json(
        body: String,
        status: Int = 200,
    ) = MockResponse
        .Builder()
        .code(status)
        .addHeader("Content-Type", "application/json")
        .body(body)
        .build()

    companion object {
        /** The connection ends without an answer. */
        const val NO_ANSWER = 0
        private const val AUDI = """{"key":"audi","name":"Audi","searchNames":["Ауди"]}"""
        private const val TOYOTA = """{"key":"toyota","name":"Toyota","searchNames":["Тойота"]}"""

        fun idOf(number: Int) = UUID(0, number.toLong()).toString()

        fun Garage.waitForHome(isSo: (Home) -> Boolean = { true }): Home {
            waitUntil("the home is read") { home.value?.let { !it.reading && isSo(it) } == true }
            return home.value!!
        }

        fun Garage.waitForCar(): OpenCar {
            waitUntil("the car is read") { car.value?.reading == false }
            return car.value!!
        }
    }
}
