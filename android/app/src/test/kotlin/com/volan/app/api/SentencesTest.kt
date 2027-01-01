package com.volan.app.api

import com.volan.app.R
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.io.File

@RunWith(RobolectricTestRunner::class)
class SentencesTest {
    @Test
    fun everyCodeOfTheContractHasItsSentenceInBothLanguages() {
        val codes = codesIn(File(System.getProperty("garageContract")!!).readText())
        // Without these the test no longer finds the codes
        assertTrue(
            "$codes",
            codes.containsAll(setOf("CAR_NOT_FOUND", "CAR_ARCHIVED", "PHONE_NOT_FOUND", "IDEMPOTENCY_KEY_REUSED") + alsoInAnEnum),
        )
        val missing = codes.filter { ApiProblem(it).sentence == R.string.problem_unknown }
        assertEquals("Codes without a sentence in api/Sentences.kt", emptyList<String>(), missing)
        val english = codes.associateWith { say("en", it) }
        // Android shows the English sentence where the Bulgarian one is missing
        for (code in codes) assertNotEquals("$code has no sentence in Bulgarian", english[code], say("bg", code))
    }

    @Test
    fun aCodeWithoutASentenceIsUnknown() {
        assertEquals("That did not work. Please try it again later.", say("en", "BRAND_NEW_CODE"))
        assertEquals("Това не беше успешно. Моля, опитайте отново по-късно.", say("bg", "BRAND_NEW_CODE"))
    }

    /** Codes of a refused fill that the check of an import also says about one entry, as the values of an enum. */
    private val alsoInAnEnum = setOf("FUEL_MISSING", "ODOMETER_DOES_NOT_FIT")

    /** The contract has no list of its codes; it names them in its descriptions and examples. The values of an enum look the same. */
    private fun codesIn(contract: String): Set<String> {
        val values = Regex("""enum: \[([^]]*)]""").findAll(contract).flatMap { it.groupValues[1].split(", ") }.toSet()
        return Regex("""\b[A-Z]+(?:_[A-Z]+)+\b""").findAll(contract).map { it.value }.toSet() - (values - alsoInAnEnum)
    }

    private fun say(
        language: String,
        code: String,
    ): String {
        RuntimeEnvironment.setQualifiers("+$language")
        return RuntimeEnvironment.getApplication().getString(ApiProblem(code).sentence)
    }
}
