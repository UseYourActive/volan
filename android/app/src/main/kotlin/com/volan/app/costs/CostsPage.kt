package com.volan.app.costs

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.rememberTextMeasurer
import com.volan.app.R
import com.volan.app.garage.dayOf
import com.volan.app.garage.notReadAgain
import com.volan.app.garage.spaced
import com.volan.app.generated.garage.v1.models.CostKind
import com.volan.app.shared.Again
import com.volan.app.shared.Empty
import com.volan.app.shared.FineLine
import com.volan.app.shared.LargeNumber
import com.volan.app.shared.ListRow
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.Sides
import com.volan.app.shared.date
import com.volan.app.shared.money
import com.volan.app.shared.moneyInParts
import com.volan.app.shared.month
import com.volan.app.shared.wholeNumber
import com.volan.app.theme.Sizes
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth

/** In percent: a sum that does not fit on one line gets smaller until it does. */
private val SIZES_OF_THE_SUM = 100 downTo 20 step 5
private const val PERCENT = 100f

/** What a person does on the page with the costs. */
internal class CostsActions(
    val choose: (Time) -> Unit = {},
    val again: () -> Unit = {},
    val back: () -> Unit = {},
)

/**
 * What a car costs in a chosen time. Every amount is one of the service; here they are only written and drawn.
 *
 * @param name of the car; null as long as nobody knows it
 * @param archivedAt in milliseconds; null for a car that is in use
 */
@Composable
internal fun CostsPage(
    name: String?,
    archivedAt: Long?,
    shown: OpenCosts,
    actions: CostsActions,
) {
    val said = shown.said
    val first = said == null && shown.problem == null
    val archived = archivedAt != null
    BackHandler(onBack = actions.back)
    PageFrame(
        title = stringResource(R.string.costs_title),
        onBack = actions.back,
        again = if (first || shown.gone) null else Again(shown.reading, actions.again),
        rows = true,
    ) {
        if (shown.gone) {
            item { Problem(stringResource(R.string.problem_car_not_found)) }
            return@PageFrame
        }
        if (name != null) spaced { Text(name) }
        if (archivedAt != null) {
            spaced { Text(stringResource(R.string.car_archived, LocalContext.current.date(dayOf(Instant.ofEpochMilli(archivedAt))))) }
        }
        spaced { Times(shown.time, actions.choose) }
        if (first) item { Loading(stringResource(R.string.costs_loading)) }
        if (said == null && shown.problem != null) spaced { Text(stringResource(R.string.costs_nothing_kept)) }
        notReadAgain(shown.problem, said?.readAt, actions.again)
        when {
            said == null -> Unit
            said.totalCents == 0L -> item { Empty(stringResource(nothingPaid(shown.time, archived))) }
            else -> costs(said, shown.time, archived)
        }
    }
}

@StringRes
private fun nothingPaid(
    time: Time,
    archived: Boolean,
) = when {
    archived -> R.string.costs_none_archived
    time == Time.EVERYTHING -> R.string.costs_none_at_all
    else -> R.string.costs_none
}

/** Four texts beside each other; the chosen one has a line below it, so that nobody needs a colour. */
@Composable
private fun Times(
    chosen: Time,
    onChoose: (Time) -> Unit,
) {
    val name = stringResource(R.string.costs_times)
    val ink = MaterialTheme.colorScheme.onSurface
    FlowRow(
        Modifier.selectableGroup().semantics { contentDescription = name },
        horizontalArrangement = Arrangement.spacedBy(Sizes.Space3),
    ) {
        for (time in Time.entries) {
            Box(
                Modifier
                    .heightIn(min = Sizes.Touch)
                    .widthIn(min = Sizes.Touch)
                    .selectable(time == chosen, role = Role.RadioButton) { onChoose(time) },
                Alignment.CenterStart,
            ) {
                Text(
                    stringResource(time.word),
                    Modifier.drawBehind {
                        if (time == chosen) drawRect(ink, Offset(0f, size.height), Size(size.width, Sizes.Line.toPx()))
                    },
                )
            }
        }
    }
}

private fun LazyListScope.costs(
    said: CostsOfTime,
    time: Time,
    archived: Boolean,
) {
    spaced { Sum(said, time) }
    spaced { ForTheKilometres(said, archived) }
    item {
        Column {
            FineLine()
            Heading(R.string.costs_by_month)
            // Of two equal ones the newest
            val most = said.months.asReversed().maxByOrNull { it.cents }
            if (most != null) {
                val words = LocalContext.current
                Text(stringResource(R.string.costs_most, words.money(most.cents), words.month(YearMonth.parse(most.name))))
                Bars(said.months, Modifier.padding(top = Sizes.Space3))
            }
            Heading(R.string.costs_by_kind)
        }
    }
    items(said.kinds) { CostRow(stringResource(kindOf(it)), it.cents) }
    item {
        Column {
            FineLine()
            Heading(R.string.costs_month_by_month)
        }
    }
    // design D5.3 exception: every month at once, because these rows say the numbers of the bars to a screen reader
    items(said.months.asReversed()) { CostRow(LocalContext.current.month(YearMonth.parse(it.name)), it.cents) }
    item { FineLine() }
}

@Composable
private fun Heading(
    @StringRes text: Int,
) = Text(
    stringResource(text),
    Modifier.padding(top = Sizes.Space3, bottom = Sizes.Space1).semantics { heading() },
    style = MaterialTheme.typography.titleLarge,
)

/** The large number of the page, its cents smaller. A screen reader hears the whole amount once. */
@Composable
private fun Sum(
    said: CostsOfTime,
    time: Time,
) {
    val words = LocalContext.current
    val whole = words.money(said.totalCents)
    val (euros, cents) = words.moneyInParts(said.totalCents)
    Column {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val style = MaterialTheme.typography.displayLarge
            val measurer = rememberTextMeasurer()
            val size =
                remember(euros, style, LocalDensity.current, constraints.maxWidth) {
                    val sizes = SIZES_OF_THE_SUM.map { style.fontSize * (it / PERCENT) }
                    sizes.firstOrNull { measurer.measure(euros, style.copy(fontSize = it)).size.width <= constraints.maxWidth }
                        ?: sizes.last()
                }
            FlowRow(Modifier.semantics(mergeDescendants = true) { contentDescription = whole }) {
                LargeNumber(euros, urgent = false, Modifier.alignByBaseline(), size)
                Text(cents, Modifier.alignByBaseline(), style = MaterialTheme.typography.titleLarge)
            }
        }
        Text(
            when (time) {
                Time.MONTHS -> stringResource(R.string.costs_in_months)

                // The year of the answer: one that was kept in December can be read in January
                Time.THIS_YEAR, Time.LAST_YEAR -> stringResource(R.string.costs_in_year, "${LocalDate.ofEpochDay(said.until).year}")

                Time.EVERYTHING -> stringResource(R.string.costs_in_all)
            },
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.titleLarge,
        )
    }
}

@Composable
private fun ForTheKilometres(
    said: CostsOfTime,
    archived: Boolean,
) {
    val words = LocalContext.current
    if (said.centsPer100Km == null || said.kilometres == null) {
        Text(stringResource(if (archived) R.string.costs_no_kilometres_archived else R.string.costs_no_kilometres))
        return
    }
    Column {
        Text(stringResource(R.string.costs_per_100_km, words.money(said.centsPer100Km)), style = MaterialTheme.typography.titleLarge)
        Text(stringResource(R.string.costs_over_km, words.wholeNumber(said.kilometres)))
    }
}

/** Read together: "March 2026, €640.00" */
@Composable
private fun CostRow(
    name: String,
    cents: Long,
) = ListRow(Modifier.semantics(mergeDescendants = true) {}) {
    Sides(end = { Text(LocalContext.current.money(cents)) }) { Text(name) }
}

/** The kinds of the contract; one that the service adds later has no word yet. */
@StringRes
private fun kindOf(cost: Cost) =
    when (cost.name) {
        CostKind.INSURANCE.value -> R.string.paper_insurance
        CostKind.INSPECTION.value -> R.string.paper_inspection
        CostKind.VIGNETTE.value -> R.string.paper_vignette
        CostKind.TAX.value -> R.string.paper_tax
        CostKind.MAINTENANCE.value -> R.string.cost_maintenance
        CostKind.REPAIR.value -> R.string.cost_repair
        CostKind.TYRES.value -> R.string.cost_tyres
        CostKind.PARKING.value -> R.string.cost_parking
        CostKind.TOLL.value -> R.string.cost_toll
        CostKind.WASH.value -> R.string.cost_wash
        CostKind.FINE.value -> R.string.cost_fine
        CostKind.OTHER.value -> R.string.cost_other
        CostKind.FUEL.value -> R.string.cost_fuel
        else -> R.string.cost_unknown
    }
