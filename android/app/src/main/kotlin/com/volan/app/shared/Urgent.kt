package com.volan.app.shared

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import com.volan.app.R
import com.volan.app.theme.Sizes
import java.time.LocalDate
import java.time.temporal.ChronoUnit

private const val MONTHS = 12L

/** Every month, or every second, and so on: the first that leaves room between the names. */
private val STEPS = listOf(1, 2, 3, 4, 6)

/**
 * The one large number of a page. It has the accent only when it is [urgent]: ended, or about to end.
 *
 * @param size only for a number that would not fit in its usual one
 */
@Composable
fun LargeNumber(
    text: String,
    urgent: Boolean,
    modifier: Modifier = Modifier,
    size: TextUnit = TextUnit.Unspecified,
) = Text(
    text,
    modifier,
    color = if (urgent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
    fontSize = size,
    style = MaterialTheme.typography.displayLarge,
)

/** A stripe in the accent at the start of a row. The row also says it in words, for those who do not see the colour. */
@Composable
fun Modifier.urgentMark(urgent: Boolean): Modifier {
    if (!urgent) return this
    val colour = MaterialTheme.colorScheme.primary
    return drawBehind {
        val width = Sizes.Mark.toPx()
        val start = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - width
        drawRect(colour, Offset(start, 0f), Size(width, size.height))
    }
}

/**
 * Twelve months from today on, with a dot on each of the [days]. What is over stands at today, what comes later is left out. It
 * has no words for a screen reader: the rows below it say the same.
 */
@Composable
fun YearAhead(
    today: LocalDate,
    days: List<LocalDate>,
    isUrgent: (LocalDate) -> Boolean,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val style = MaterialTheme.typography.bodySmall
    val ink = MaterialTheme.colorScheme.onSurface
    val quiet = MaterialTheme.colorScheme.onSurfaceVariant
    val line = MaterialTheme.colorScheme.outline
    val accent = MaterialTheme.colorScheme.primary
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val end = today.plusMonths(MONTHS)
    val length = ChronoUnit.DAYS.between(today, end).toFloat()

    fun shareOf(day: LocalDate) = (ChronoUnit.DAYS.between(today, day) / length).coerceAtLeast(0f)

    val now = stringResource(R.string.today)
    val dots = remember(today, days) { days.filter { it <= end } }
    val months = remember(today) { (1..MONTHS).map { today.withDayOfMonth(1).plusMonths(it) }.filter { it <= end } }
    val first = remember(now, style, density) { measurer.measure(now, style) }
    val names = remember(today, context, style, density) { months.map { measurer.measure(context.shortMonth(it), style) } }

    BoxWithConstraints(modifier.fillMaxWidth()) {
        val height = with(density) { first.size.height.toDp() } + Sizes.Space3
        val width = constraints.maxWidth.toFloat()
        val gap = with(density) { Sizes.Space1.toPx() }
        val shown = remember(names, first, width) { namesThatFit(names, months.map { shareOf(it) * width }, first.size.width, width, gap) }
        // A text for the eyes only: a drawing has no words for a screen reader
        Canvas(Modifier.fillMaxWidth().height(height)) {
            val radius = Sizes.Dot.toPx() / 2
            val y = radius + 1
            // The outermost dots would otherwise be cut in half
            val room = size.width - 2 * radius

            fun x(share: Float): Float {
                val fromStart = radius + share * room
                return if (layoutDirection == LayoutDirection.Ltr) fromStart else size.width - fromStart
            }
            drawLine(line, Offset(x(0f), y), Offset(x(1f), y))
            for (month in months) drawLine(line, Offset(x(shareOf(month)), y), Offset(x(shareOf(month)), y + radius))
            drawLine(ink, Offset(x(0f), 0f), Offset(x(0f), y + 2 * radius))
            for (day in dots.sortedDescending()) drawCircle(if (isUrgent(day)) accent else ink, radius, Offset(x(shareOf(day)), y))
            name(first, 0f, ink)
            for ((i, start) in shown) name(names[i], start, quiet)
        }
    }
}

private fun DrawScope.name(
    text: TextLayoutResult,
    fromStart: Float,
    colour: Color,
) {
    val x = if (layoutDirection == LayoutDirection.Ltr) fromStart else size.width - fromStart - text.size.width
    drawText(text, colour, Offset(x, size.height - text.size.height))
}

/** The names that stand beside each other with a gap, as their number and where they begin. "Today" is always there. */
private fun namesThatFit(
    names: List<TextLayoutResult>,
    places: List<Float>,
    first: Int,
    width: Float,
    gap: Float,
): List<Pair<Int, Float>> {
    fun every(step: Int) =
        names.indices
            .filter { it % step == step - 1 || step == 1 }
            .map { it to places[it] }
            .filter { (i, start) -> start >= first + gap && start + names[i].size.width <= width }

    fun fits(row: List<Pair<Int, Float>>) = row.zipWithNext().all { (a, b) -> a.second + names[a.first].size.width + gap <= b.second }
    return STEPS.map(::every).firstOrNull(::fits).orEmpty()
}
