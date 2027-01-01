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
import com.volan.app.R
import com.volan.app.shared.Draft
import com.volan.app.shared.Place
import com.volan.app.shared.Sending
import com.volan.app.signin.Doing
import com.volan.app.signin.Step
import kotlinx.coroutines.delay
import java.time.Duration

/** The names of the pages in [Place.pages]. The ones of a car have its number behind a space. */
private const val ADD = "add" // not shown: the name of a page
private const val ARCHIVED = "archived" // not shown: the name of a page
private const val CAR = "car" // not shown: the name of a page
private const val CHANGE = "change" // not shown: the name of a page
private const val FEATURE = "feature-" // not shown: the name of a page begins with it

/** So often a form without a connection looks whether it is back. */
private val LOOK_AGAIN = Duration.ofSeconds(5)

/** What somebody who is signed in sees: the first page, and above it those they opened. */
@Composable
internal fun GaragePages(
    step: Step.SignedIn,
    garage: Garage,
    days: Days,
    onSignOut: () -> Unit,
    place: Place = Place.remembered(),
    person: String? = null,
    features: List<CarFeature> = CAR_FEATURES,
) {
    remember(place, person, garage.session) { place.apply { openFor(person, garage.session) } }
    val home by garage.home.collectAsState()
    val car by garage.car.collectAsState()
    var today by remember { mutableStateOf(days.today()) }
    var allPapers by rememberSaveable { mutableStateOf(false) }
    // Here, so that the place in a list is still there after the way back from a car
    val list = rememberLazyListState()
    val archivedList = rememberLazyListState()
    val signingOut = step.doing == Doing.SIGNING_OUT

    val page = place.pages.lastOrNull()
    val carId = page?.substringAfter(' ', "")?.ifEmpty { null }

    val owner = LocalLifecycleOwner.current
    LaunchedEffect(owner, signingOut) {
        // The browser comes and goes while signing out; nothing is read for whoever leaves
        if (signingOut) return@LaunchedEffect
        owner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            garage.seen()
            while (true) {
                today = days.today()
                delay(days.untilTomorrow().toMillis() + 1)
            }
        }
    }
    LaunchedEffect(carId, signingOut) {
        if (carId == null || signingOut) garage.close() else garage.open(carId)
    }

    if (page == null || signingOut) {
        val out = {
            place.clear()
            onSignOut()
        }
        val actions =
            HomeActions(
                out,
                garage::readAgain,
                { allPapers = true },
                garage::readMore,
                open = { place.open("$CAR $it") },
                add = { place.open(ADD) },
                archived = {
                    place.open(ARCHIVED)
                    garage.readArchived()
                },
            )
        val added = place.said?.takeIf { it.what == CarSaid.ADDED }?.name
        LaunchedEffect(added) { if (added != null) list.scrollToItem(0) }
        HomePage(step, home, today, allPapers, actions, list, added)
        return
    }

    val changes = garage.own("changes") { calls, scope -> CarChanges(calls, scope, garage) } // not shown: a key
    val sending by changes.state.collectAsState()
    val back = {
        place.keep(page, null)
        place.back()
        changes.clear()
    }
    val open = { next: String ->
        changes.clear()
        place.open(next)
    }
    val shown = car?.takeIf { it.carId == carId } ?: OpenCar(carId.orEmpty())
    LaunchedEffect(sending.done) { sending.done?.let { finish(place, page, sending, changes) } }

    val feature = features.find { page.startsWith("$FEATURE${it.name} ") }
    when {
        page == ARCHIVED -> {
            val archived by garage.archived.collectAsState()
            LaunchedEffect(garage) { if (garage.archived.value == null) garage.readArchived() }
            val actions = HomeActions(again = garage::readArchived, moreCars = garage::readMoreArchived, open = { open("$CAR $it") })
            ArchivedPage(archived, actions, back, archivedList)
        }

        page == ADD || page == "$CHANGE $carId" -> {
            FormOfCar(page, carId, shown, garage, days, place, changes, sending, back)
        }

        feature != null && carId != null -> {
            feature.Page(CarOfFeature(carId, shown.car?.name, shown.archivedAt != null, place, garage), back)
        }

        else -> {
            val known = CarOfFeature(carId.orEmpty(), shown.car?.name, shown.archivedAt != null, place, garage)
            CarPage(
                shown,
                garage::readCarAgain,
                back,
                CarActions(
                    change = {
                        open("$CHANGE $carId")
                        garage.readToChange(carId.orEmpty())
                    },
                    archive = { act(place) { changes.archive(carId.orEmpty()) } },
                    bringBack = { act(place) { changes.bringBack(carId.orEmpty()) } },
                ),
                sending.takeIf { it.of == carId } ?: Sending.State(),
                place.told(),
                features.map { { it.Entry(known) { open("$FEATURE${it.name} $carId") } } },
            )
        }
    }
}

@Composable
private fun FormOfCar(
    page: String,
    carId: String?,
    shown: OpenCar,
    garage: Garage,
    days: Days,
    place: Place,
    changes: CarChanges,
    sending: Sending.State,
    onBack: () -> Unit,
) {
    val lists = garage.own("lists") { calls, scope -> CarLists(calls, scope) } // not shown: a key
    val choices by lists.state.collectAsState()
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(lists, owner) {
        owner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            lists.readMakes()
            while (true) {
                delay(LOOK_AGAIN.toMillis())
                if (lists.state.value.noConnection) lists.readMakes()
            }
        }
    }
    val typed = place.draft(page)
    LaunchedEffect(page, shown.said) {
        // What the service says now goes below what was typed: saving replaces everything, also what somebody else changed meanwhile
        shown.said?.let { place.keep(page, (place.draft(page) ?: Draft()).copy(before = it.fields())) }
    }
    val draft =
        when {
            carId == null -> typed ?: Draft()

            shown.said != null -> typed?.takeIf { it.before.isNotEmpty() }

            // Typed before the process ended, and the car cannot be read now: it stays visible
            shown.problem != null -> typed?.takeIf { it.changed }

            else -> null
        }
    val makeKey = draft?.let { CarTyped(it).makeKey }.orEmpty()
    LaunchedEffect(lists, makeKey, choices.noConnection) {
        lists.readModels(makeKey, again = lists.state.value.models.problem != null && !choices.noConnection)
    }
    val mine = sending.takeIf { it.of == (carId ?: draft?.key) } ?: Sending.State()
    CarFormPage(
        CarFormShown(
            isNew = carId == null,
            draft,
            choices,
            mine,
            notRead = shown.problem.takeIf { carId != null && shown.said == null },
            shown.gone,
            archived = shown.archivedAt != null,
            place.told(),
            days.lastYearOfACar(),
        ),
        CarFormActions(
            newest = { place.draft(page) ?: Draft() },
            keep = { place.keep(page, it) },
            send = { ready, details ->
                place.say(null)
                when {
                    carId == null -> {
                        val sent = ready.sending(details.toString())
                        place.keep(page, sent)
                        changes.add(details, sent.key.orEmpty())
                    }

                    // Without the last answer nobody knows what the change would replace
                    shown.said == null -> {
                        garage.readToChange(carId)
                    }

                    else -> {
                        place.keep(page, ready)
                        changes.change(carId, details)
                    }
                }
            },
            clearProblem = changes::clear,
            back = onBack,
            readCar = { garage.readToChange(carId.orEmpty()) },
            readMakes = lists::readMakes,
            readModels = { lists.readModels(makeKey, again = true) },
            bringBack = { act(place) { changes.bringBack(carId.orEmpty()) } },
        ),
    )
}

/** What was said before is over as soon as the person does the next thing. */
private fun act(
    place: Place,
    what: () -> Unit,
) {
    place.say(null)
    what()
}

/** Something worked: the page says so, unless the person went somewhere else meanwhile. */
private fun finish(
    place: Place,
    page: String,
    sending: Sending.State,
    changes: CarChanges,
) {
    val said = sending.done ?: return
    val saved = (page == ADD && place.draft(page)?.key == sending.of) || (page == "$CHANGE ${sending.of}" && said.what == CarSaid.CHANGED)
    when {
        saved -> {
            place.keep(page, null)
            place.back(said)
        }

        page.endsWith(" ${sending.of}") -> {
            place.say(said)
        }
    }
    changes.clear()
}

private fun Place.told() =
    when (said?.what) {
        CarSaid.CHANGED -> R.string.car_changed
        CarSaid.ARCHIVED -> R.string.car_archive_done
        CarSaid.RESTORED -> R.string.car_restored
        else -> null
    }
