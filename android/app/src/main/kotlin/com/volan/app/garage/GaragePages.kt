package com.volan.app.garage

import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.volan.app.costs.Costs
import com.volan.app.costs.CostsPages
import com.volan.app.signin.Doing
import com.volan.app.signin.Step
import kotlinx.coroutines.delay

/** What somebody who is signed in sees: the first page, and above it the page of the car they opened, with its costs. */
@Composable
internal fun GaragePages(
    step: Step.SignedIn,
    garage: Garage,
    costs: Costs,
    days: Days,
    onSignOut: () -> Unit,
) {
    val home by garage.home.collectAsState()
    val car by garage.car.collectAsState()
    var today by remember { mutableStateOf(days.today()) }
    var opened by rememberSaveable { mutableStateOf<String?>(null) }
    var costsOpen by rememberSaveable { mutableStateOf(false) }
    var allPapers by rememberSaveable { mutableStateOf(false) }
    // Here, so that the place in the list is still there after the way back from a car
    val list = rememberLazyListState()
    val signingOut = step.doing == Doing.SIGNING_OUT

    val owner = LocalLifecycleOwner.current
    LaunchedEffect(owner, signingOut) {
        // The browser comes and goes while signing out; nothing is read for whoever leaves
        if (signingOut) return@LaunchedEffect
        owner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            garage.seen()
            costs.seen()
            while (true) {
                today = days.today()
                delay(days.untilTomorrow().toMillis() + 1)
            }
        }
    }
    LaunchedEffect(opened, signingOut) {
        val carId = opened
        if (carId == null || signingOut) garage.close() else garage.open(carId)
    }

    LaunchedEffect(opened, costsOpen, signingOut) {
        if (opened == null || !costsOpen || signingOut) costs.close()
    }

    val shown = opened
    if (shown == null || signingOut) {
        HomePage(
            step,
            home,
            today,
            allPapers,
            HomeActions(onSignOut, garage::readAgain, { allPapers = true }, garage::readMore, { opened = it }),
            list,
        )
    } else {
        val openCar = car?.takeIf { it.carId == shown } ?: OpenCar(shown)
        if (costsOpen) {
            CostsPages(openCar, costs) { gone ->
                costsOpen = false
                if (gone) opened = null
            }
        } else {
            CarPage(openCar, garage::readCarAgain, { costsOpen = true }) { opened = null }
        }
    }
}
