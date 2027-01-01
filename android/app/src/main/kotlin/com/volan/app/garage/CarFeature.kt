package com.volan.app.garage

import androidx.compose.runtime.Composable
import com.volan.app.api.Calls
import com.volan.app.attachments.attachmentsOfCar
import com.volan.app.costs.costsOfCar
import com.volan.app.expenses.expensesOfCar
import com.volan.app.fuel.fuelOfCar
import com.volan.app.papers.papersOfCar
import com.volan.app.shared.Place
import kotlinx.coroutines.CoroutineScope

/**
 * The car whose page is open, for the features.
 *
 * @param archived then nothing about it can be changed
 * @param place for what somebody types into a form of the feature
 */
class CarOfFeature(
    val carId: String,
    val name: String?,
    val archived: Boolean,
    val place: Place,
    private val garage: Garage,
) {
    /**
     * What a feature needs longer than its page is shown, such as what it read or sends. It is made at the first use and lives until
     * the person signs out or the process ends.
     *
     * @param key of the feature, and of the car when it belongs to one
     */
    fun <T : Any> own(
        key: String,
        make: (calls: Calls, scope: CoroutineScope) -> T,
    ): T = garage.own(key, make)
}

/** What a feature adds to the page of a car: an entry there, and a page of its own. */
interface CarFeature {
    /** Names its page in the [Place]; no other feature has the same. */
    val name: String

    /** Stands between "Change the car" and "Archive the car", in a page whose rows keep their own distance. */
    @Composable
    fun Entry(
        car: CarOfFeature,
        onOpen: () -> Unit,
    )

    @Composable
    fun Page(
        car: CarOfFeature,
        onBack: () -> Unit,
    )
}

/**
 * In the order of the page. Each one stands in the folder of its feature and is null until that is built, so that nobody who builds
 * one of them has to change this list.
 */
internal val CAR_FEATURES: List<CarFeature> = listOfNotNull(papersOfCar, fuelOfCar, expensesOfCar, costsOfCar, attachmentsOfCar)
