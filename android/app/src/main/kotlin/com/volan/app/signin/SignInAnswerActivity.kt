package com.volan.app.signin

import android.app.Activity
import android.os.Bundle
import com.volan.app.VolanApp
import net.openid.appauth.AuthorizationManagementActivity

/**
 * The browser opens it when the sign-in is over. Another app can open it too, so an answer that nobody waits for ends here:
 * nothing changes on the screen, and a sign-in that is running goes on.
 */
class SignInAnswerActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val answer = intent.data
        if (answer != null && (application as VolanApp).signIn.isAwaited(answer)) {
            startActivity(AuthorizationManagementActivity.createResponseHandlingIntent(this, answer))
        }
        finish()
    }
}
