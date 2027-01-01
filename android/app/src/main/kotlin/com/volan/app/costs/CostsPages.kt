package com.volan.app.costs

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import com.volan.app.garage.OpenCar

/**
 * The costs of the open [car], with the time that the person chose.
 *
 * @param onBack is told whether the car is gone: then there is no page of the car to go back to
 */
@Composable
internal fun CostsPages(
    car: OpenCar,
    costs: Costs,
    onBack: (gone: Boolean) -> Unit,
) {
    val open by costs.shown.collectAsState()
    var chosen by rememberSaveable { mutableStateOf(Time.MONTHS.name) }
    val time = Time.entries.find { it.name == chosen } ?: Time.MONTHS
    LaunchedEffect(car.carId) { costs.open(car.carId, time) }

    val known = open?.takeIf { it.carId == car.carId && it.time == time } ?: OpenCosts(car.carId, time)
    val shown = if (car.gone) known.copy(said = null, gone = true) else known
    val actions =
        CostsActions(
            choose = {
                chosen = it.name
                costs.open(car.carId, it)
            },
            again = costs::readAgain,
            back = { onBack(shown.gone) },
        )
    CostsPage(car.car?.name, car.archivedAt, shown, actions)
}
