package com.volan.app.garage

import com.volan.app.api.Calls
import com.volan.app.costs.Costs
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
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

    @Volatile
    var papers = listOf<PlayedPaper>()

    /** What the cars cost between two days, as the body of the answer. */
    @Volatile
    var costs: (from: String, to: String) -> String = { from, to ->
        """{"from":"$from","to":"$to","totalCents":0,"byKind":[],"byMonth":[]}"""
    }

    /** The status with which a path that contains the key fails. */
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

    fun costs(
        kept: KeptGarage,
        onGone: (String) -> Unit = {},
    ) = Costs(kept, { Calls("http://127.0.0.1:${server.port}") { "token" } }, onGone, clock) { sinceStart }

    private fun answerTo(request: RecordedRequest): MockResponse {
        failing.entries
            .find {
                it.key in request.target
            }?.let {
                val code = if (it.value == 403) "NOT_ALLOWED" else "UNEXPECTED"
                return json("""{"title":"No","status":${it.value},"code":"$code"}""", it.value)
            }
        val path = request.url.encodedPath
        return when {
            path == "/garage/v1/cars" -> {
                val from = request.url.queryParameter("after")?.toInt() ?: 0
                val size = request.url.queryParameter("size")!!.toInt()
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
                val inUse = cars.joinToString { """{"carId":"${idOf(it.number)}","name":"${it.name}","missing":[]}""" }
                json("""{"papers":[${entries.joinToString()}],"cars":[$inUse]}""")
            }

            path.endsWith("/costs") && cars.any { idOf(it.number) in path } -> {
                json(costs(request.url.queryParameter("from")!!, request.url.queryParameter("to")!!))
            }

            else -> {
                cars.find { path.endsWith(idOf(it.number)) }?.let { json(jsonOf(it)) }
                    ?: json("""{"title":"No","status":404,"code":"CAR_NOT_FOUND"}""", 404)
            }
        }
    }

    private fun jsonOf(car: PlayedCar) =
        """{"carId":"${idOf(car.number)}","name":"${car.name}","createdAt":"2026-12-01T10:00:00Z"${car.more}}"""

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
