package com.volan.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** What Android lint does not see in Compose: a text that stays in one language, and a colour or size beside the theme. */
class SourcesTest {
    @Test
    fun aPageTakesItsTextsColoursAndSizesFromOnePlace() {
        val files = File("src/main/kotlin").walk().filter { it.extension == "kt" && it.parentFile?.name != "theme" }.toList()
        val pages = files.filter { DRAWS in it.readText() }
        assertTrue("No page found, or this test no longer finds them", pages.isNotEmpty())
        val found = pages.flatMap { file -> problemsIn(file.readText()).map { "${file.name}:$it" } }
        assertEquals("", found.joinToString("\n"))
    }

    @Test
    fun aWrittenTextIsFound() {
        assertEquals(listOf("1 \"Hello\"$TEXT"), problemsIn("""Text("Hello")"""))
        assertEquals(listOf("1 \"Здравей\"$TEXT"), problemsIn("""Icon(arrow, contentDescription = "Здравей")"""))
        assertEquals(listOf("2 \" cars\"$TEXT"), problemsIn("val text =\n    \"\${count(\"\")} cars\""))
        assertEquals(listOf("1 \"km\"$TEXT"), problemsIn("Text(\"\"\"km\"\"\")"))
    }

    @Test
    fun aColourOrASizeBesideTheThemeIsFound() {
        val wrong =
            listOf(
                "Color(0xFF006A6A)",
                "Color.Red",
                "Color.hsl(1f, 1f, 1f)",
                "colorResource(R.color.a)",
                "dynamicLightColorScheme(context)",
                "android.graphics.Color.parseColor(a)",
            )
        for (code in wrong) assertEquals(code, listOf(COLOUR), problemsIn(code).map { ":" + it.substringAfter(":") })
        for (code in listOf("Modifier.padding(12.dp)", "fontSize = 14.sp", "1.5.dp")) assertEquals(code, 1, problemsIn(code).size)
    }

    @Test
    fun theAccentAndTheButtonsOfMaterialAreOnlyInTheirOwnFile() {
        val files = File("src/main/kotlin").walk().filter { it.extension == "kt" && it.name !in MAY_USE_THE_ACCENT }
        val found = files.flatMap { file -> ACCENT.findAll(file.readText()).map { "${file.name}: ${it.value}" } }.toList()
        assertEquals(
            "Take a part of shared/Buttons.kt or shared/Urgent.kt; the accent is only for what docs/design.md, D2 names",
            emptyList<String>(),
            found,
        )
        for (wrong in listOf("MaterialTheme.colorScheme.primary,", "import androidx.compose.material3.TextButton")) {
            assertTrue(wrong, ACCENT.containsMatchIn(wrong))
        }
    }

    @Test
    fun whatNobodyReadsIsAllowed() {
        val fine =
            """
            // Text("Hello") in Color.Red
            /* "Hello" */
            Text("${'$'}count: ${'$'}{words.of(count)}", color = MaterialTheme.colorScheme.primary)
            Text(stringResource(R.string.back), Modifier.padding(Sizes.Space1).background(Color.Transparent))
            LaunchedEffect("start") {} // not shown: the name of the effect
            """.trimIndent()
        assertEquals(emptyList<String>(), problemsIn(fine))
    }

    /** Every problem as `line what`. */
    private fun problemsIn(source: String): List<String> {
        val (code, texts) = split(source)
        val lines = source.lines()
        val written =
            texts
                .filter { (_, text) -> LETTERS.containsMatchIn(text) }
                .filter { (line, _) -> ALLOWED !in lines[line - 1] }
                .map { (line, text) -> line to "\"$text\"$TEXT" }
        val beside =
            code.lines().flatMapIndexed { i, line ->
                COLOURS.findAll(line).map { i + 1 to "${it.value}$COLOUR" } + SIZES.findAll(line).map { i + 1 to "${it.value}$SIZE" }
            }
        return (written + beside).sortedBy { it.first }.map { (line, what) -> "$line $what" }
    }

    /** The code without comments and texts, and the written part of each text with its line. What stands in `${}` is code. */
    private fun split(source: String): Pair<String, List<Pair<Int, String>>> {
        val code = StringBuilder()
        val texts = mutableListOf<Pair<Int, String>>()
        var at = 0

        fun skip(to: Int) {
            code.append(source.substring(at, to).filter { it == '\n' })
            at = to
        }

        fun end(
            of: String,
            from: Int,
        ) = source.indexOf(of, from).let { if (it < 0) source.length else it }

        fun readCode(inText: Boolean) {
            var depth = 0
            while (at < source.length) {
                when {
                    source.startsWith("//", at) -> {
                        skip(end("\n", at))
                    }

                    source.startsWith("/*", at) -> {
                        skip(minOf(end("*/", at) + 2, source.length))
                    }

                    source.startsWith("'\"'", at) -> {
                        skip(at + 3)
                    }

                    source[at] == '"' -> {
                        val line = source.substring(0, at).count { it == '\n' } + 1
                        val quote = if (source.startsWith("\"\"\"", at)) "\"\"\"" else "\""
                        val text = StringBuilder()
                        skip(at + quote.length)
                        while (at < source.length && !source.startsWith(quote, at)) {
                            when {
                                quote.length == 1 && source[at] == '\\' -> {
                                    skip(at + 2)
                                }

                                source.startsWith("\${", at) -> {
                                    skip(at + 2)
                                    readCode(inText = true)
                                }

                                source[at] == '$' -> {
                                    skip(at + 1 + source.drop(at + 1).takeWhile { it.isLetterOrDigit() || it == '_' }.length)
                                }

                                else -> {
                                    text.append(source[at])
                                    skip(at + 1)
                                }
                            }
                        }
                        skip(minOf(at + quote.length, source.length))
                        texts += line to text.toString()
                    }

                    inText && source[at] == '}' && depth == 0 -> {
                        skip(at + 1)
                        return
                    }

                    else -> {
                        if (source[at] == '{') depth++
                        if (source[at] == '}') depth--
                        code.append(source[at++])
                    }
                }
            }
        }
        readCode(inText = false)
        return code.toString() to texts
    }

    private companion object {
        /** The main button; what has ended or ends soon; the list of the colours itself. */
        val MAY_USE_THE_ACCENT = setOf("Buttons.kt", "Urgent.kt", "Colours.kt")
        const val DRAWS = "import androidx.compose."
        const val ALLOWED = "// not shown: "
        const val TEXT =
            ": every text belongs into res/values and res/values-bg; when nobody reads it, end the line with \"$ALLOWED\" and what it is"
        const val COLOUR = ": a colour of its own: take one of MaterialTheme.colorScheme"
        const val SIZE = ": a size of its own: take one of theme/Sizes.kt, or add a name for it"
        val LETTERS = Regex("""\p{L}{2,}""")
        val COLOURS =
            Regex("""\bColor\s*\(|\bColor\.(?!Transparent\b|Unspecified\b)\w+|\bcolorResource\b|\bdynamic(?:Light|Dark)ColorScheme\b""")
        val ACCENT =
            Regex(
                """\bcolorScheme\s*\.\s*primary\b|\bimport androidx\.compose\.material3\.(?:Text|Outlined|Elevated|FilledTonal)?Button$""",
                RegexOption.MULTILINE,
            )
        val SIZES = Regex("""\b\d+(?:\.\d+)?f?\.(?:dp|sp|em)\b""")
    }
}
