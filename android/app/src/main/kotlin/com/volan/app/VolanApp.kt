package com.volan.app

import android.app.Application
import android.security.NetworkSecurityPolicy
import com.volan.app.signin.Kept
import com.volan.app.signin.Provider
import com.volan.app.signin.Servers
import com.volan.app.signin.SignIn

/** What lives as long as the process, however often Android makes the page again. */
class VolanApp : Application() {
    /** Whether `http` is allowed stands only in the network setting of the build: never in the release. */
    val signIn by lazy {
        val servers = Servers { NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted(it) }
        SignIn(Kept(this), servers, Provider(this)).apply { start() }
    }
}
