package com.volan.app.garage

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.generated.garage.v1.models.Fuel
import com.volan.app.shared.Again
import com.volan.app.shared.FineLine
import com.volan.app.shared.ListRow
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame
import com.volan.app.shared.SecondButton
import com.volan.app.shared.Sides
import com.volan.app.shared.date
import com.volan.app.theme.Sizes
import java.time.Instant

/** One car with everything that is known about it. What is not known is left out together with its name. */
@Composable
internal fun CarPage(
    shown: OpenCar,
    onAgain: () -> Unit,
    onCosts: () -> Unit,
    onBack: () -> Unit,
) {
    val car = shown.car
    val first = car == null && shown.problem == null
    BackHandler(onBack = onBack)
    PageFrame(
        title = car?.name ?: stringResource(R.string.car_title),
        onBack = onBack,
        again = if (first || shown.gone) null else Again(shown.reading, onAgain),
        rows = true,
    ) {
        if (first) item { Loading(stringResource(R.string.car_loading)) }
        notReadAgain(shown.problem, car?.readAt, onAgain)
        if (shown.archivedAt != null) {
            spaced { Text(stringResource(R.string.car_archived, LocalContext.current.date(dayOf(Instant.ofEpochMilli(shown.archivedAt))))) }
        }
        if (car == null) return@PageFrame
        val values = valuesOf(car)
        if (values.isEmpty()) {
            item { Text(stringResource(R.string.car_only_name)) }
        } else {
            items(values) { (name, value) -> ValueRow(name, value) }
            item { FineLine() }
        }
        item { SecondButton(stringResource(R.string.costs_title), onCosts, Modifier.padding(top = Sizes.Space2)) }
    }
}

/** A value is a text of the owner, or one of the app. */
private class Value(
    val text: String? = null,
    @get:StringRes val word: Int? = null,
)

@Composable
private fun ValueRow(
    @StringRes name: Int,
    value: Value,
) {
    // Read together: "Make, Toyota"
    ListRow(Modifier.semantics(mergeDescendants = true) {}) {
        Sides(end = { Text(value.text ?: stringResource(value.word!!)) }) {
            Text(stringResource(name), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

private fun valuesOf(car: Car): List<Pair<Int, Value>> =
    listOfNotNull(
        car.plate?.let { R.string.car_plate to Value(it) },
        car.make?.let { R.string.car_make to Value(it) },
        car.model?.let { R.string.car_model to Value(it) },
        car.year?.let { R.string.car_year to Value(it.toString()) },
        fuelOf(car)?.let { R.string.car_fuel to Value(word = it) },
    )

/** Null also for a fuel that the service added later: the app has no word for it. */
@StringRes
private fun fuelOf(car: Car) =
    when (car.fuel) {
        Fuel.PETROL.value -> R.string.fuel_petrol
        Fuel.DIESEL.value -> R.string.fuel_diesel
        Fuel.LPG.value -> R.string.fuel_lpg
        Fuel.CNG.value -> R.string.fuel_cng
        Fuel.ELECTRIC.value -> R.string.fuel_electric
        else -> null
    }
