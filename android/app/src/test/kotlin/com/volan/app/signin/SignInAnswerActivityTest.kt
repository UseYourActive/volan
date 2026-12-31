package com.volan.app.signin

import android.content.Intent
import androidx.core.net.toUri
import com.volan.app.VolanApp
import net.openid.appauth.AuthorizationManagementActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf

@RunWith(RobolectricTestRunner::class)
class SignInAnswerActivityTest {
    private val app = RuntimeEnvironment.getApplication() as VolanApp
    private val back = "${app.packageName}:/signed-in"

    @Test
    fun theAnswerThatIsWaitedForGoesOn() {
        Kept(app).awaited = Awaited("ours", signOut = false)
        val next = openedAfter("$back?code=x&state=ours")!!
        assertEquals(AuthorizationManagementActivity::class.java.name, next.component!!.className)
        assertEquals("$back?code=x&state=ours".toUri(), next.data)
    }

    @Test
    fun aForeignAnswerEndsThere() {
        Kept(app).awaited = Awaited("ours", signOut = false)
        assertNull(openedAfter("$back?code=x&state=foreign"))
        assertNull(openedAfter("$back?error=access_denied"))
    }

    @Test
    fun anAnswerThatNobodyAskedForEndsThere() = assertNull(openedAfter("$back?code=x&state=ours"))

    private fun openedAfter(address: String): Intent? {
        val activity =
            Robolectric
                .buildActivity(
                    SignInAnswerActivity::class.java,
                    Intent(Intent.ACTION_VIEW, address.toUri()),
                ).create()
                .get()
        assertTrue("It stays open", activity.isFinishing)
        return shadowOf(activity).nextStartedActivity
    }
}
