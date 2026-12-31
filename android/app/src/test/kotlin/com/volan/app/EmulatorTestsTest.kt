package com.volan.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** The emulator is slow, so it gets only what Robolectric cannot show (docs/architecture.md). */
class EmulatorTestsTest {
    @Test
    fun atMostTenTestsNeedTheEmulator() {
        val count = testsIn(File("src/androidTest").walk().filter { it.extension in setOf("kt", "java") }.map { it.readText() })
        assertTrue("src/androidTest has no test, or this test no longer finds them", count > 0)
        assertTrue("src/androidTest has $count tests, at most $MOST are allowed: use Robolectric in src/test", count <= MOST)
    }

    @Test
    fun everyWayToWriteATestIsCounted() {
        val source =
            """
            @Test fun a() = Unit
            @Test(timeout = 5) fun b() = Unit
            @Ignore @org.junit.Test
            fun c() = Unit
            @TestOnly fun helper() = Unit
            """
        assertEquals(3, testsIn(sequenceOf(source)))
    }

    private fun testsIn(sources: Sequence<String>) = sources.sumOf { TEST.findAll(it).count() }

    private companion object {
        const val MOST = 10
        val TEST = Regex("""@(?:org\.junit\.)?Test\b""")
    }
}
