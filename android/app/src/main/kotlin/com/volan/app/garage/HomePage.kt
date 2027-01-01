package com.volan.app.garage

import androidx.annotation.StringRes
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.sentence
import com.volan.app.generated.garage.v1.models.PaperKind
import com.volan.app.shared.Again
import com.volan.app.shared.Empty
import com.volan.app.shared.FineLine
import com.volan.app.shared.LargeNumber
import com.volan.app.shared.ListRow
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.SecondButton
import com.volan.app.shared.Sides
import com.volan.app.shared.SmallButton
import com.volan.app.shared.Told
import com.volan.app.shared.YearAhead
import com.volan.app.shared.count
import com.volan.app.shared.date
import com.volan.app.shared.dateAndTime
import com.volan.app.shared.daysLarge
import com.volan.app.shared.untilTheEnd
import com.volan.app.shared.urgentMark
import com.volan.app.signin.Doing
import com.volan.app.signin.Step
import com.volan.app.theme.Sizes
import java.time.Instant
import java.time.LocalDate

/** So many papers are shown at first, also when none of them ends soon. */
private const val FIRST_PAPERS = 5

/** The next page of the cars is read when this many are left below. */
private const val NEAR_THE_END = 5

/** What a person does on the first page. */
internal class HomeActions(
    val signOut: () -> Unit = {},
    val again: () -> Unit = {},
    val allPapers: () -> Unit = {},
    /** Once more after it failed, or by itself on scrolling. */
    val moreCars: (again: Boolean) -> Unit = {},
    val open: (carId: String) -> Unit = {},
    val add: () -> Unit = {},
    val archived: () -> Unit = {},
)

/**
 * What ends next over all cars, and the cars.
 *
 * @param home null as long as nobody knows what the phone kept
 * @param allPapers whether the person asked for those that end later, too
 * @param added the name of the car that was just added
 */
@Composable
internal fun HomePage(
    step: Step.SignedIn,
    home: Home?,
    today: LocalDate,
    allPapers: Boolean,
    actions: HomeActions,
    state: LazyListState = rememberLazyListState(),
    added: String? = null,
) {
    val signingOut = step.doing == Doing.SIGNING_OUT
    val failed = home?.papers?.problem != null || home?.cars?.problem != null
    val first = home == null || (home.nothingKept && !failed)
    PageFrame(
        title = stringResource(R.string.home_title),
        top = { TopRow(step, actions.signOut) },
        again = if (signingOut || first) null else Again(home.reading, actions.again),
        // The place that was kept over a turn would be lost in a page that has no list yet
        state = if (signingOut || first) rememberLazyListState() else state,
        rows = true,
    ) {
        if (added != null && !signingOut) spaced { Told(stringResource(R.string.car_added, added)) }
        when {
            signingOut -> item { Loading(stringResource(R.string.signout_running)) }
            home == null || first -> item { Loading(stringResource(R.string.home_loading)) }
            else -> lists(home, today, allPapers, actions)
        }
    }
}

private val Home.nothingKept get() = papers.all == null && cars.all == null

@Composable
private fun TopRow(
    step: Step.SignedIn,
    onSignOut: () -> Unit,
) {
    FlowRow(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(R.string.app_name), style = MaterialTheme.typography.titleLarge)
        FlowRow(itemVerticalAlignment = Alignment.CenterVertically) {
            if (step.name != null) Text(step.name, Modifier.padding(end = Sizes.Space1))
            SmallButton(stringResource(R.string.signout_button), onSignOut, enabled = step.doing == null)
        }
    }
}

private fun LazyListScope.lists(
    home: Home,
    today: LocalDate,
    allPapers: Boolean,
    actions: HomeActions,
) {
    val (papers, cars) = home
    // The same reason twice would only be longer
    val both = papers.problem != null && cars.problem != null
    if (both) {
        if (home.nothingKept) spaced { Text(stringResource(R.string.home_nothing_kept)) }
        notReadAgain(cars.problem, listOfNotNull(papers.readAt, cars.readAt).minOrNull(), actions.again)
    }
    if (cars.all?.isEmpty() == true && papers.all.isNullOrEmpty()) {
        if (!both) notReadAgain(cars.problem, cars.readAt, actions.again)
        item { Empty(stringResource(R.string.home_no_cars), action = stringResource(R.string.cars_add), onAction = actions.add) }
        item { SmallButton(stringResource(R.string.cars_archived), actions.archived, Modifier.padding(top = Sizes.Space1)) }
        return
    }
    if (!both) notReadAgain(papers.problem, papers.readAt, actions.again)
    papers.all?.let { papersOf(it, today, allPapers, actions) }

    val problem = cars.problem.takeUnless { both }
    if (cars.all.isNullOrEmpty() && problem == null) return
    item {
        Text(
            stringResource(R.string.cars_title),
            Modifier.padding(top = Sizes.Space3, bottom = Sizes.Space2).semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
    }
    // Above the list: it grows on scrolling, and a button below it would run away
    spaced {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Sizes.Space1)) {
            SecondButton(stringResource(R.string.cars_add), actions.add)
            SmallButton(stringResource(R.string.cars_archived), actions.archived)
        }
    }
    notReadAgain(problem, cars.readAt, actions.again)
    cars.all?.let { carsOf(it, home, actions) }
}

/** How old the data is, and why it could not be read again. */
internal fun LazyListScope.notReadAgain(
    problem: ApiProblem?,
    readAt: Long?,
    onAgain: () -> Unit,
) {
    if (problem == null) return
    if (readAt != null) {
        spaced { Text(stringResource(R.string.last_read, LocalContext.current.dateAndTime(Instant.ofEpochMilli(readAt)))) }
    }
    spaced { Problem(stringResource(problem.sentence), number = problem.number, onAgain = onAgain.takeIf { problem.againHelps }) }
}

internal fun LazyListScope.spaced(content: @Composable () -> Unit) = item { Box(Modifier.padding(bottom = Sizes.Space2)) { content() } }

private fun LazyListScope.papersOf(
    all: List<Paper>,
    today: LocalDate,
    showAll: Boolean,
    actions: HomeActions,
) {
    if (all.isEmpty()) {
        item { Empty(stringResource(R.string.home_no_papers)) }
        return
    }
    val sorted = all.sortedBy { it.dueOn }
    val urgent = sorted.count { it.daysLeft(today) <= SOON_DAYS }
    val shown = if (showAll) sorted else sorted.take(maxOf(urgent, FIRST_PAPERS))
    item { FirstPaper(sorted.first(), today) { actions.open(sorted.first().carId) } }
    item {
        YearAhead(
            today,
            sorted.map { it.lastDay },
            isUrgent = { it <= today.plusDays(SOON_DAYS) },
            Modifier.padding(vertical = Sizes.Space2),
        )
    }
    items(shown.drop(1), key = { "${it.paperId} ${it.dueOn} ${it.payment}" }) { PaperRow(it, today) { actions.open(it.carId) } }
    item { FineLine() }
    if (shown.size < sorted.size) {
        item {
            Column(Modifier.padding(top = Sizes.Space2)) {
                val words = LocalContext.current
                Text(words.count(R.plurals.papers_shown, shown.size, sorted.size))
                SecondButton(stringResource(R.string.papers_more), actions.allPapers, Modifier.padding(top = Sizes.Space1))
            }
        }
    }
}

/** The one that ends first, as the large number of the page. */
@Composable
private fun FirstPaper(
    paper: Paper,
    today: LocalDate,
    onOpen: () -> Unit,
) {
    val words = LocalContext.current
    val left = paper.daysLeft(today)
    val sentence =
        when {
            paper.payment -> paymentSentence(left)
            left < 0 -> R.string.paper_ended_on
            left <= SOON_DAYS -> R.string.paper_ends_soon_on
            else -> R.string.paper_ends_on
        }
    Column(Modifier.fillMaxWidth().clickable(onClick = onOpen)) {
        LargeNumber(words.daysLarge(paper.lastDay, today), urgent = left <= SOON_DAYS)
        Text(stringResource(R.string.paper_of_car, stringResource(kindOf(paper)), paper.carName))
        Text(stringResource(sentence, words.date(paper.lastDay)))
    }
}

@Composable
private fun PaperRow(
    paper: Paper,
    today: LocalDate,
    onOpen: () -> Unit,
) {
    val left = paper.daysLeft(today)
    val word =
        when {
            left < 0 -> if (paper.payment) R.string.payment_overdue else R.string.paper_ended
            left <= SOON_DAYS -> if (paper.payment) R.string.payment_due_soon else R.string.paper_ends_soon
            else -> null
        }
    ListRow(Modifier.clickable(onClick = onOpen).urgentMark(word != null).padding(start = Sizes.Space2)) {
        Column {
            Sides(end = { if (word != null) Text(stringResource(word), style = MaterialTheme.typography.titleSmall) }) {
                Text(stringResource(kindOf(paper)), style = MaterialTheme.typography.titleMedium)
            }
            Text(paper.carName)
            Text(
                LocalContext.current.run {
                    if (paper.payment) stringResource(paymentSentence(left), date(paper.lastDay)) else untilTheEnd(paper.lastDay, today)
                },
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}

/** Also for the archived ones. */
internal fun LazyListScope.carsOf(
    cars: List<Car>,
    home: Home,
    actions: HomeActions,
) {
    // design D5.3 exception: the next cars come on scrolling and not with a button, as ticket 71 asks. The count below stays
    val more = home.nextAfter != null && home.cars.problem == null
    itemsIndexed(cars, key = { _, car -> car.carId }) { i, car ->
        if (more && i == cars.size - NEAR_THE_END) LaunchedEffect(cars.size, home.reading) { actions.moreCars(false) }
        ListRow(Modifier.clickable { actions.open(car.carId) }) {
            Sides(end = { Text(car.plate ?: stringResource(R.string.car_no_plate), color = MaterialTheme.colorScheme.onSurfaceVariant) }) {
                Text(car.name)
            }
        }
    }
    item {
        // Also here: with few cars, or after a jump to the end, the row above was never on the screen
        if (more) LaunchedEffect(cars.size, home.reading) { actions.moreCars(false) }
        Column {
            FineLine()
            Text(
                LocalContext.current.count(if (home.nextAfter == null) R.plurals.cars_all else R.plurals.cars_shown, cars.size),
                Modifier.padding(vertical = Sizes.Space2),
            )
            if (home.readingMore) Loading(stringResource(R.string.cars_loading_more))
            home.moreProblem?.let { problem ->
                Problem(
                    stringResource(problem.sentence),
                    number = problem.number,
                    onAgain = { actions.moreCars(true) }.takeIf { problem.againHelps },
                )
            }
        }
    }
}

@StringRes
private fun paymentSentence(left: Int) = if (left < 0) R.string.payment_was_due_on else R.string.payment_due_on

/** The kinds of the contract; one that the service adds later has no word yet. */
@StringRes
private fun kindOf(paper: Paper) =
    when (paper.kind) {
        PaperKind.INSURANCE.value -> R.string.paper_insurance
        PaperKind.INSPECTION.value -> R.string.paper_inspection
        PaperKind.VIGNETTE.value -> R.string.paper_vignette
        PaperKind.TAX.value -> R.string.paper_tax
        else -> R.string.paper_unknown
    }
