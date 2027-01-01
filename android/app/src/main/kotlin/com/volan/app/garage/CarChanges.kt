package com.volan.app.garage

import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.generated.garage.v1.apis.CarsApi
import com.volan.app.generated.garage.v1.models.CarDetails
import com.volan.app.shared.Said
import com.volan.app.shared.Sending
import kotlinx.coroutines.CoroutineScope
import java.util.UUID

internal const val CAR_ARCHIVED = "CAR_ARCHIVED"

/** What a page says after one of the changes below. */
internal object CarSaid {
    const val ADDED = "added"
    const val CHANGED = "changed"
    const val ARCHIVED = "archived"
    const val RESTORED = "restored"
}

/** Adds, changes and archives cars at the service. Only what the service answered gets onto the phone. */
internal class CarChanges(
    private val calls: Calls,
    scope: CoroutineScope,
    private val garage: Garage,
) {
    private val sending = Sending(scope)
    val state = sending.state

    /** @param key the same for a second try, so that a lost answer adds one car. [Sending.State.of] says it for a car without a number */
    fun add(
        details: CarDetails,
        key: String,
    ) = sending.send(key) {
        val added = calls.ask(::CarsApi) { addCar(key, details) }
        garage.added(added)
        Said(CarSaid.ADDED, added.name)
    }

    fun change(
        carId: String,
        details: CarDetails,
    ) = send(carId, CarSaid.CHANGED) {
        garage.changed(carId, calls.ask(::CarsApi) { changeCar(UUID.fromString(carId), details) })
    }

    fun archive(carId: String) =
        send(carId, CarSaid.ARCHIVED) { garage.changed(carId, calls.ask(::CarsApi) { archiveCar(UUID.fromString(carId)) }) }

    fun bringBack(carId: String) =
        send(carId, CarSaid.RESTORED) {
            calls.ask(::CarsApi) { restoreCar(UUID.fromString(carId)) }
            garage.broughtBack(carId)
        }

    fun clear() = sending.clear()

    private fun send(
        carId: String,
        said: String,
        call: suspend () -> Unit,
    ) = sending.send(carId) {
        try {
            call()
        } catch (e: ApiProblem) {
            if (e.isGone) garage.gone(carId, e)
            if (e.code == CAR_ARCHIVED) garage.archivedMeanwhile(carId)
            throw e
        }
        Said(said)
    }
}
