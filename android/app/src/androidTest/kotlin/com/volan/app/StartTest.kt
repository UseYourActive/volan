package com.volan.app

import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Test

class StartTest {
    private val phone = InstrumentationRegistry.getInstrumentation()

    @Test
    fun theShrunkAppStartsAndShowsItsName() {
        val app = phone.targetContext
        phone.startActivitySync(app.packageManager.getLaunchIntentForPackage(app.packageName)!!)
        phone.assertShows("Volan")
    }
}
