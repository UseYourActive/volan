package com.volan.app.costs

import com.volan.app.Look
import com.volan.app.Pictures
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth

/** The page in every state and look, on a phone so high that all of the page is in the picture. */
@RunWith(ParameterizedRobolectricTestRunner::class)
class CostsPicturesTest(
    look: Look,
) {
    @get:Rule
    val picture = Pictures(look, height = if (look.letters > 1) 4600 else 2400)

    private val family get() = picture.say("Made-up family car", "Измислената семейна кола")

    @Test
    fun costs() = page("page-costs", OpenCosts("1", Time.MONTHS, year(mapOf(1 to 64_000, 5 to 18_000, 7 to 5000, 9 to 39_900))))

    /** A sum of five digits, a name of one word with 60 letters, every kind, one expensive month, and no kilometres. */
    @Test
    fun costsLongWords() =
        page(
            "page-costs-long-words",
            OpenCosts(
                "1",
                Time.THIS_YEAR,
                year(mapOf(3 to 1_234_500, 4 to 900), from = YearMonth.of(2026, 1))
                    .copy(totalCents = 8_888_867, kinds = KINDS, kilometres = null, centsPer100Km = null),
            ),
            name = "Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagenx",
        )

    @Test
    fun costsEverything() =
        page(
            "page-costs-everything",
            OpenCosts(
                "1",
                Time.EVERYTHING,
                said(List(46) { Cost("${YearMonth.of(2023, 3).plusMonths(it.toLong())}", if (it < 42) (it * 37L % 11) * 2500 else 0) }),
            ),
        )

    @Test
    fun costsOld() =
        page("page-costs-old", OpenCosts("1", Time.LAST_YEAR, year(mapOf(2 to 5000), from = YearMonth.of(2026, 1)), problem = noConnection))

    @Test
    fun costsNothingKept() = page("page-costs-nothing-kept", OpenCosts("1", Time.MONTHS, problem = noConnection))

    @Test
    fun costsLoading() = page("page-costs-loading", OpenCosts("1", Time.MONTHS))

    @Test
    fun costsNothingPaid() = page("page-costs-nothing-paid", OpenCosts("1", Time.MONTHS, year(emptyMap()).copy(totalCents = 0)))

    @Test
    fun costsGone() = page("page-costs-gone", OpenCosts("1", Time.MONTHS, gone = true))

    @Test
    fun costsArchived() =
        page(
            "page-costs-archived",
            OpenCosts("1", Time.MONTHS, year(mapOf(0 to 100)).copy(kilometres = null, centsPer100Km = null)),
            archivedAt = READ,
        )

    private fun page(
        file: String,
        shown: OpenCosts,
        name: String = family,
        archivedAt: Long? = null,
    ) = picture.ofPage(
        file,
    ) { CostsPage(name, archivedAt, shown.copy(reading = shown.said == null && shown.problem == null), CostsActions()) }

    private fun year(
        cents: Map<Int, Long>,
        from: YearMonth = YearMonth.of(2026, 2),
    ) = said(List(12) { Cost("${from.plusMonths(it.toLong())}", cents[it] ?: 0) })

    private fun said(months: List<Cost>) =
        CostsOfTime(
            READ,
            LocalDate.of(2026, 12, 31).toEpochDay(),
            126_900,
            listOf(Cost("REPAIR", 64_000), Cost("TYRES", 39_900), Cost("MAINTENANCE", 18_000), Cost("PARKING", 5000)),
            months,
            8000,
            1586,
        )

    companion object {
        private val READ = Instant.parse("2026-12-28T16:40:00Z").toEpochMilli()
        private val noConnection = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
        private val KINDS =
            listOf(
                "REPAIR",
                "INSURANCE",
                "INSPECTION",
                "VIGNETTE",
                "TAX",
                "MAINTENANCE",
                "TYRES",
                "PARKING",
                "TOLL",
                "WASH",
                "FINE",
                "OTHER",
                "FUEL",
                "unknown_default_open_api",
            ).mapIndexed { i, kind -> Cost(kind, 1_234_567L - i * 90_000) }

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun looks() = Look.entries
    }
}
