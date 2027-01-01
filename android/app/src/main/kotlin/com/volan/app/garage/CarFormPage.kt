package com.volan.app.garage

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.sentence
import com.volan.app.generated.garage.v1.models.CarDetails
import com.volan.app.generated.garage.v1.models.Fuel
import com.volan.app.shared.ChoiceField
import com.volan.app.shared.Confirm
import com.volan.app.shared.Draft
import com.volan.app.shared.Entry
import com.volan.app.shared.FieldLook
import com.volan.app.shared.ListField
import com.volan.app.shared.Loading
import com.volan.app.shared.MainButton
import com.volan.app.shared.More
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.Sending
import com.volan.app.shared.TextField
import com.volan.app.shared.Told
import com.volan.app.shared.optional
import com.volan.app.theme.Sizes

/**
 * What the form of a car shows.
 *
 * @param draft null as long as nobody knows what the form begins with
 * @param sending the last try to save; its problem belongs to this form
 * @param notRead why the car could not be read before the change
 * @param archived the car is archived and has to be brought back first
 * @param told what just worked
 */
internal class CarFormShown(
    val isNew: Boolean,
    val draft: Draft?,
    val lists: CarChoices = CarChoices(),
    val sending: Sending.State = Sending.State(),
    val notRead: ApiProblem? = null,
    val gone: Boolean = false,
    val archived: Boolean = false,
    @get:StringRes val told: Int? = null,
    val lastYear: Int,
)

/** What a person does in the form of a car. */
internal class CarFormActions(
    val keep: (Draft) -> Unit = {},
    val send: (Draft, CarDetails) -> Unit = { _, _ -> },
    /** The refused value was changed. */
    val clearProblem: () -> Unit = {},
    val back: () -> Unit = {},
    val readCar: () -> Unit = {},
    val readMakes: () -> Unit = {},
    val readModels: () -> Unit = {},
    val bringBack: () -> Unit = {},
)

/** One form for a new car and for a known one. */
@Composable
internal fun CarFormPage(
    shown: CarFormShown,
    actions: CarFormActions,
) {
    val draft = shown.draft
    val problem = shown.sending.problem
    var asked by rememberSaveable { mutableStateOf(false) }
    val list = rememberLazyListState()
    // Going back while it is saved changes nothing about the saving
    val back = { if (draft?.changed == true && !shown.gone) asked = true else actions.back() }
    val above = problem != null && problem.refused().isEmpty()
    BackHandler(onBack = back)
    LaunchedEffect(problem) { if (above) list.animateScrollToItem(0) }

    PageFrame(stringResource(if (shown.isNew) R.string.cars_add else R.string.car_change), onBack = back, state = list) {
        if (shown.told != null) item { Told(stringResource(shown.told)) }
        if (shown.gone) {
            item { Problem(stringResource(R.string.problem_car_not_found)) }
            return@PageFrame
        }
        if (shown.archived) {
            if (problem != null && problem.code != CAR_ARCHIVED) item { Problem(stringResource(problem.sentence), number = problem.number) }
            item { Text(stringResource(R.string.problem_car_archived)) }
            item { MainButton(stringResource(R.string.car_restore), actions.bringBack, enabled = !shown.sending.working) }
            return@PageFrame
        }
        notReadAgain(shown.notRead, readAt = null, actions.readCar)
        if (draft == null) {
            if (shown.notRead == null) item { Loading(stringResource(R.string.car_loading)) }
            return@PageFrame
        }
        messages(shown, draft, problem.takeIf { above })
        // One entry: a wrong field below the edge of the screen can then be shown, and nothing about it is forgotten on scrolling
        item { CarForm(shown, draft, actions) }
    }
    if (asked) {
        Confirm(
            stringResource(R.string.form_discard_title),
            stringResource(R.string.form_discard_text),
            yes = stringResource(R.string.form_discard),
            no = stringResource(R.string.form_discard_no),
            onYes = {
                asked = false
                actions.back()
            },
            onNo = { asked = false },
        )
    }
}

private fun LazyListScope.messages(
    shown: CarFormShown,
    draft: Draft,
    problem: ApiProblem?,
) {
    if (draft.kept && draft.changed) item { Told(stringResource(R.string.form_kept)) }
    if (problem != null) {
        // The main button is the way to try again
        item { Problem(stringResource(problem.sentence), number = problem.number) }
    } else if (shown.lists.noConnection && shown.notRead == null) {
        item { Problem(stringResource(R.string.form_no_connection)) }
    }
}

@Composable
private fun CarForm(
    shown: CarFormShown,
    draft: Draft,
    actions: CarFormActions,
) {
    val car = CarTyped(draft)
    val lists = shown.lists
    val sending = shown.sending
    val refused = sending.problem?.refused().orEmpty()
    val focus = remember { CarField.entries.associateWith { FocusRequester() } }
    val keys = LocalFocusManager.current
    // What is wrong is told once the person left a list or pressed the button, and not while they begin to type
    var told by rememberSaveable { mutableStateOf(emptyList<String>()) }
    var more by rememberSaveable { mutableStateOf(car[CarField.FUEL].isNotEmpty()) }
    LaunchedEffect(sending.problem) {
        if (CarField.FUEL in refused) more = true
        refused.firstOrNull { it != CarField.FUEL }?.let { focus.getValue(it).requestFocus() }
    }

    fun change(
        field: CarField,
        to: Draft,
    ) {
        if (field in refused) actions.clearProblem()
        actions.keep(to)
    }

    fun leave(field: CarField) {
        val settled = car.settled(lists.makes.entries, lists.modelsNow(car))
        if (settled.draft != draft) actions.keep(settled.draft)
        if (car[field].isNotBlank()) told = (told + field.key).distinct()
    }

    fun send() {
        if (sending.working) return
        val settled = car.settled(lists.makes.entries, lists.modelsNow(car))
        val wrong = CarField.entries.firstOrNull { settled.wrong(it, shown.lastYear, lists) != null }
        told = CarField.entries.map { it.key }
        if (wrong != null) {
            if (settled.draft != draft) actions.keep(settled.draft)
            focus.getValue(wrong).requestFocus()
        } else {
            keys.clearFocus()
            actions.send(settled.draft, settled.details())
        }
    }

    @Composable
    fun look(
        field: CarField,
        name: String,
        help: Int?,
    ): FieldLook {
        val wrong = car.wrong(field, shown.lastYear, lists).takeIf { field.key in told }
        val sentence = wrong ?: if (field in refused) sending.problem?.sentenceFor(field) else null
        // The numbers are only in the sentence for the year
        return FieldLook(
            name,
            help?.let {
                stringResource(it)
            },
            sentence?.let { stringResource(it, FIRST_YEAR, shown.lastYear) },
            focus.getValue(field),
        )
    }

    Column(verticalArrangement = Arrangement.spacedBy(Sizes.Space2)) {
        TextField(
            look(CarField.NAME, stringResource(R.string.car_name), R.string.car_name_example),
            car[CarField.NAME],
            { change(CarField.NAME, car.typed(CarField.NAME, it)) },
            ::send,
            KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Next),
        )
        Column {
            val old = car[CarField.MAKE].isNotBlank() && car.makeKey.isEmpty() && !car.makeOpen
            ListField(
                look(
                    CarField.MAKE,
                    optional(stringResource(R.string.car_make)),
                    helpOf(lists.makes, old, R.string.car_make_example),
                ),
                car[CarField.MAKE],
                lists.makes.entries,
                car.makeKey.ifEmpty { null },
                { change(CarField.MAKE, car.typed(CarField.MAKE, it)) },
                { change(CarField.MAKE, car.chosen(CarField.MAKE, it)) },
                onEnter = { keys.clearFocus() },
                onLeave = { leave(CarField.MAKE) },
                onAgain = actions.readMakes.takeIf { lists.makes.problem != null && lists.makes.entries == null },
            )
        }
        Column {
            val models = if (lists.modelsOf == car.makeKey) lists.models else Choices()
            val old = car.model.isNotBlank() && car.modelKey.isEmpty() && !car.modelOpen
            // An old model can stay with its old make, which has no list
            val help =
                when {
                    car.modelOff -> R.string.car_make_first
                    car.makeKey.isEmpty() -> R.string.list_old
                    else -> helpOf(models, old, R.string.car_model_example)
                }
            ListField(
                look(CarField.MODEL, optional(stringResource(R.string.car_model)), help),
                car.model,
                models.entries,
                car.modelKey.ifEmpty { null },
                { change(CarField.MODEL, car.typed(CarField.MODEL, it)) },
                { change(CarField.MODEL, car.chosen(CarField.MODEL, it)) },
                onEnter = { keys.clearFocus() },
                onLeave = { leave(CarField.MODEL) },
                enabled = !car.modelOff,
                onAgain = actions.readModels.takeIf { car.makeKey.isNotEmpty() && models.problem != null },
            )
        }
        TextField(
            look(CarField.PLATE, optional(stringResource(R.string.car_plate)), R.string.car_plate_example),
            car[CarField.PLATE],
            { change(CarField.PLATE, car.typed(CarField.PLATE, it)) },
            ::send,
            KeyboardOptions(KeyboardCapitalization.Characters, autoCorrectEnabled = false, imeAction = ImeAction.Next),
        )
        TextField(
            look(CarField.YEAR, optional(stringResource(R.string.car_year)), R.string.car_year_example),
            car[CarField.YEAR],
            { change(CarField.YEAR, car.typed(CarField.YEAR, it)) },
            ::send,
            KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
        )
        More(more, { more = it }) {
            ChoiceField(look(CarField.FUEL, optional(stringResource(R.string.car_fuel)), null), fuels(), car[CarField.FUEL]) {
                change(CarField.FUEL, car.chosen(CarField.FUEL, it))
            }
        }
        val button =
            when {
                shown.isNew -> if (sending.working) R.string.car_adding else R.string.car_add
                else -> if (sending.working) R.string.car_saving else R.string.car_save
            }
        MainButton(stringResource(button), ::send, Modifier.fillMaxWidth(), enabled = !sending.working)
    }
}

private fun CarChoices.modelsNow(car: CarTyped) = models.entries.takeIf { modelsOf == car.makeKey }

/** What stands below a list while nothing is wrong in it. */
@StringRes
private fun helpOf(
    list: Choices,
    old: Boolean,
    @StringRes example: Int,
) = when {
    old -> R.string.list_old
    list.entries != null -> example
    list.problem != null -> R.string.list_failed
    else -> R.string.list_loading
}

@Composable
private fun fuels() =
    listOf(Entry("", stringResource(R.string.car_fuel_none))) +
        Fuel.entries.mapNotNull { fuel -> fuelWord(fuel.value)?.let { Entry(fuel.value, stringResource(it)) } }

/** The fields that the service refused. Empty when the problem belongs above the form. */
private fun ApiProblem.refused(): List<CarField> =
    when (code) {
        "MAKE_NOT_IN_LIST" -> listOf(CarField.MAKE)

        // not shown: a code
        "MODEL_NOT_OF_MAKE" -> listOf(CarField.MODEL)

        // not shown: a code
        else -> CarField.entries.filter { field -> fields.any { it.removeSuffix("Key") == field.key } } // not shown: a part of a name
    }

@StringRes
private fun ApiProblem.sentenceFor(field: CarField) = if (field == CarField.YEAR) R.string.car_year_wrong else sentence
