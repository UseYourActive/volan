package com.volan.app.garage

import com.volan.app.Look
import com.volan.app.Pictures
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.shared.Sending
import com.volan.app.signin.Doing
import com.volan.app.signin.Step
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import java.time.Instant
import java.time.LocalDate

/** Both pages in every state and look, on a phone so high that all of the page is in the picture. */
@RunWith(ParameterizedRobolectricTestRunner::class)
class GaragePicturesTest(
    look: Look,
) {
    @get:Rule
    val picture = Pictures(look, height = if (look.letters > 1) 3400 else 1500)

    private val family get() = car(1, picture.say("Family car", "Семейната кола"), "TEST 045")
    private val van get() =
        car(
            2,
            picture.say(
                "Old van for the garden and everything that does not fit in it",
                "Старият бус за градината и всичко, което не се побира",
            ),
            "TEST 044",
        )
    private val oneWord get() = car(3, "Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagen", "TEST 042")
    private val trailer get() = car(4, picture.say("Trailer", "Ремарке"), null)
    private val cars get() = listOf(family, van, oneWord, trailer)
    private val papers get() =
        listOf(
            paper(1, family, "INSURANCE", -3),
            paper(2, trailer, "TAX", -1),
            paper(3, van, "VIGNETTE", 12),
            paper(4, family, "INSPECTION", 63),
            paper(5, oneWord, "INSPECTION", 100),
            paper(6, family, "TAX", 181),
            paper(7, van, "NEWER", 200),
        )

    @Test
    fun home() = home("page-home", Home(Part(papers, READ), Part(cars, READ), reading = false))

    @Test
    fun homeAllFine() =
        home(
            "page-home-all-fine",
            Home(Part(listOf(paper(1, family, "TAX", 181)), READ), Part(cars, READ), 20, reading = false, readingMore = true),
        )

    @Test
    fun homeOld() =
        home("page-home-old", Home(Part(papers.take(3), READ, noConnection), Part(cars.take(2), READ, noConnection), reading = false))

    @Test
    fun homeReadingAgain() = home("page-home-reading-again", Home(Part(papers.take(1), READ), Part(cars.take(1), READ)))

    @Test
    fun homeNothingKept() =
        home("page-home-nothing-kept", Home(Part(problem = noConnection), Part(problem = noConnection), reading = false))

    @Test
    fun homeLoading() = home("page-home-loading", Home())

    @Test
    fun homeNoCars() = home("page-home-no-cars", Home(Part(emptyList(), READ), Part(emptyList(), READ), reading = false))

    @Test
    fun homeNoPapers() = home("page-home-no-papers", Home(Part(emptyList(), READ), Part(listOf(family), READ), reading = false))

    @Test
    fun homeOnePartFailed() =
        home("page-home-one-part-failed", Home(Part(problem = fault), Part(cars, READ), 20, reading = false, moreProblem = fault))

    @Test
    fun homeSigningOut() = home("page-home-signing-out", null, Doing.SIGNING_OUT)

    @Test
    fun car() = car("page-car", OpenCar(family.carId, family, reading = false))

    @Test
    fun carLongWords() =
        car("page-car-long-words", OpenCar("3", oneWord.copy(model = oneWord.name, fuel = "CNG"), ARCHIVED, reading = false))

    @Test
    fun carOld() = car("page-car-old", OpenCar(family.carId, family, reading = false, problem = noConnection))

    @Test
    fun carLoading() = car("page-car-loading", OpenCar("1"))

    @Test
    fun carOnlyName() =
        car("page-car-only-name", OpenCar("4", trailer.copy(make = null, model = null, year = null, fuel = null), reading = false))

    @Test
    fun carGone() = car("page-car-gone", OpenCar("1", reading = false, problem = ApiProblem("CAR_NOT_FOUND"), gone = true))

    @Test
    fun homeAdded() =
        picture.ofPage("page-home-added") {
            val home = Home(Part(papers.take(1), READ), Part(cars, READ), reading = false)
            HomePage(Step.SignedIn(PERSON), home, TODAY, false, HomeActions(), added = van.name)
        }

    @Test
    fun carChanged() =
        picture.ofPage("page-car-changed") { CarPage(OpenCar("1", family, reading = false), {}, {}, told = R.string.car_changed) }

    @Test
    fun carArchived() =
        picture.ofPage("page-car-archived") {
            CarPage(OpenCar("2", van, ARCHIVED, reading = false), {}, {}, told = R.string.car_archive_done)
        }

    @Test
    fun carNotArchived() =
        picture.ofPage("page-car-not-archived") {
            CarPage(OpenCar("1", family, reading = false), {}, {}, sending = Sending.State("1", problem = fault))
        }

    @Test
    fun archived() = archived("page-archived", Home(cars = Part(listOf(van, trailer), READ), reading = false))

    @Test
    fun archivedNone() = archived("page-archived-none", Home(cars = Part(emptyList(), READ), reading = false))

    @Test
    fun archivedFailed() = archived("page-archived-failed", Home(cars = Part(problem = fault), reading = false))

    @Test
    fun archivedLoading() = archived("page-archived-loading", Home())

    private fun archived(
        name: String,
        home: Home,
    ) = picture.ofPage(name) { ArchivedPage(home, HomeActions(), {}) }

    private fun home(
        name: String,
        home: Home?,
        doing: Doing? = null,
    ) = picture.ofPage(name) { HomePage(Step.SignedIn(PERSON, doing), home, TODAY, false, HomeActions()) }

    private fun car(
        name: String,
        shown: OpenCar,
    ) = picture.ofPage(name) { CarPage(shown, {}, {}) }

    private fun car(
        number: Int,
        name: String,
        plate: String?,
    ) = Car("$number", name, plate, "Toyota", "Corolla", 2015, "PETROL", READ, number)

    private fun paper(
        number: Int,
        car: Car,
        kind: String,
        days: Long,
    ) = Paper("p$number", car.carId, car.name, kind, TODAY.plusDays(days).toEpochDay(), number)

    companion object {
        private const val PERSON = "Anna-Magdalena Schmidt-Oberhausen von der Langen Straße"
        private val TODAY = LocalDate.of(2026, 12, 31)
        private val READ = Instant.parse("2026-12-28T16:40:00Z").toEpochMilli()
        private val ARCHIVED = READ
        private val noConnection = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
        private val fault = ApiProblem("UNEXPECTED", "0f8fad5b-d9cb-469f-a165-70867728950e", againHelps = true)

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun looks() = Look.entries
    }
}
