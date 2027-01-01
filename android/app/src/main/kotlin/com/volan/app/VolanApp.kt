package com.volan.app

import android.app.Application
import android.security.NetworkSecurityPolicy
import com.volan.app.api.Calls
import com.volan.app.costs.Costs
import com.volan.app.garage.Days
import com.volan.app.garage.Garage
import com.volan.app.garage.KeptGarage
import com.volan.app.signin.Kept
import com.volan.app.signin.Provider
import com.volan.app.signin.Servers
import com.volan.app.signin.SignIn

/** What lives as long as the process, however often Android makes the page again. */
class VolanApp : Application() {
    private val keptGarage by lazy { KeptGarage(this) }
    private val kept by lazy { Kept(this, keptGarage) }

    /** Whether `http` is allowed stands only in the network setting of the build: never in the release. */
    val signIn by lazy {
        val servers = Servers { NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted(it) }
        SignIn(kept, servers, Provider(this)).apply { start() }
    }

    /** Only used while somebody is signed in, and then the address is known. */
    val garage by lazy { Garage(keptGarage, { Calls(kept.address.orEmpty(), signIn::token) }) }
    val costs by lazy { Costs(keptGarage, { Calls(kept.address.orEmpty(), signIn::token) }, garage::gone) }
    val days = Days()
}
