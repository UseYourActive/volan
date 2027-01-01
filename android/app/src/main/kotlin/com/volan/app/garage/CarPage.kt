package com.volan.app.garage

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.api.sentence
import com.volan.app.shared.Again
import com.volan.app.shared.Confirm
import com.volan.app.shared.FineLine
import com.volan.app.shared.ListRow
import com.volan.app.shared.Loading
import com.volan.app.shared.MainButton
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.SecondButton
import com.volan.app.shared.Sending
import com.volan.app.shared.Sides
import com.volan.app.shared.Told
import com.volan.app.shared.date
import com.volan.app.theme.Sizes
import java.time.Instant

/** What a person does with the car. */
internal class CarActions(
    val change: () -> Unit = {},
    val archive: () -> Unit = {},
    val bringBack: () -> Unit = {},
)

/**
 * One car with everything that is known about it. What is not known is left out together with its name.
 *
 * @param sending the last try to archive it or to bring it back
 * @param told what just worked
 * @param entries those of the features, as rows that keep their own distance
 */
@Composable
internal fun CarPage(
    shown: OpenCar,
    onAgain: () -> Unit,
    onBack: () -> Unit,
    actions: CarActions = CarActions(),
    sending: Sending.State = Sending.State(),
    @StringRes told: Int? = null,
    entries: List<@Composable () -> Unit> = emptyList(),
) {
    val car = shown.car
    val first = car == null && shown.problem == null
    var asked by rememberSaveable { mutableStateOf(false) }
    val list = rememberLazyListState()
    BackHandler(onBack = onBack)
    // What is said stands at the top, and the button at the bottom
    LaunchedEffect(told, sending.problem) { if (told != null || sending.problem != null) list.animateScrollToItem(0) }
    PageFrame(
        title = car?.name ?: stringResource(R.string.car_title),
        onBack = onBack,
        again = if (first || shown.gone) null else Again(shown.reading, onAgain),
        state = list,
        rows = true,
    ) {
        if (told != null) spaced { Told(stringResource(told)) }
        if (first) item { Loading(stringResource(R.string.car_loading)) }
        notReadAgain(shown.problem, car?.readAt, onAgain)
        if (sending.problem != null && !shown.gone) {
            spaced { Problem(stringResource(sending.problem.sentence), number = sending.problem.number) }
        }
        if (shown.archivedAt != null) {
            spaced { Text(stringResource(R.string.car_archived, LocalContext.current.date(dayOf(Instant.ofEpochMilli(shown.archivedAt))))) }
        }
        if (car == null) return@PageFrame
        val values = valuesOf(car)
        if (values.isNotEmpty()) {
            items(values) { (name, value) -> ValueRow(name, value) }
            item { FineLine() }
        } else if (shown.archivedAt == null) {
            item { Text(stringResource(R.string.car_only_name)) }
        }
        if (shown.archivedAt == null) {
            button { MainButton(stringResource(R.string.car_change), actions.change, Modifier.fillMaxWidth(), !sending.working) }
        }
        for (entry in entries) item { entry() }
        button {
            if (shown.archivedAt == null) {
                SecondButton(stringResource(R.string.car_archive), { asked = true }, enabled = !sending.working)
            } else {
                SecondButton(stringResource(R.string.car_restore), actions.bringBack, enabled = !sending.working)
            }
        }
    }
    if (asked) {
        Confirm(
            stringResource(R.string.car_archive_title),
            stringResource(R.string.car_archive_text),
            yes = stringResource(R.string.car_archive),
            no = stringResource(R.string.car_archive_no),
            onYes = {
                asked = false
                actions.archive()
            },
            onNo = { asked = false },
        )
    }
}

private fun LazyListScope.button(content: @Composable () -> Unit) = item { Box(Modifier.padding(top = Sizes.Space2)) { content() } }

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
        fuelWord(car.fuel)?.let { R.string.car_fuel to Value(word = it) },
    )
