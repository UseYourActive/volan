package com.volan.app.costs

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import com.volan.app.shared.monthLetter
import com.volan.app.theme.Sizes
import java.time.YearMonth
import kotlin.math.round

/** Up to here every month has room for its letter. */
private const val A_YEAR = 12

/** How much of its place a bar takes. */
private const val SHARE = 0.4f

/** Every letter, or every second, and so on: the first that leaves room between them. The same for the years. */
private val LETTER_STEPS = listOf(1, 2, 3, 4, 6)
private val YEAR_STEPS = listOf(1, 2, 5, 10, 20)

/** A text below the bars, and where it begins. */
private class Below(
    val text: TextLayoutResult,
    val start: Float,
)

/**
 * One bar for each of the [months], in proportion to the largest. A month without costs keeps its place. It has no words for a
 * screen reader: the rows "Month by month" say every amount.
 */
@Composable
internal fun Bars(
    months: List<Cost>,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val measurer = rememberTextMeasurer()
    val style = MaterialTheme.typography.bodySmall
    val ink = MaterialTheme.colorScheme.onSurface
    val quiet = MaterialTheme.colorScheme.onSurfaceVariant
    val line = MaterialTheme.colorScheme.outline
    val most = months.maxOf { it.cents }.coerceAtLeast(1)
    val many = months.size > A_YEAR

    BoxWithConstraints(modifier.fillMaxWidth()) {
        val width = constraints.maxWidth.toFloat()
        val place = width / months.size
        val gap = with(density) { Sizes.Space1.toPx() } / 2
        val below =
            remember(months, context, style, density, width) {
                val dates = months.map { YearMonth.parse(it.name) }
                if (many) {
                    val years = dates.withIndex().filter { (_, month) -> month.monthValue == 1 }
                    firstThatFits(YEAR_STEPS, gap) { step ->
                        years.filter { (_, month) -> month.year % step == 0 }.map { (i, month) ->
                            val text = measurer.measure("${month.year}", style)
                            Below(text, minOf(i * place, width - text.size.width))
                        }
                    }
                } else {
                    firstThatFits(LETTER_STEPS, gap) { step ->
                        dates.withIndex().filter { (i, _) -> i % step == 0 }.map { (i, month) ->
                            val text = measurer.measure(context.monthLetter(month), style)
                            Below(text, i * place + (place - text.size.width) / 2)
                        }
                    }
                }
            }
        val letters = with(density) { (below.maxOfOrNull { it.text.size.height } ?: 0).toDp() }
        // The oldest month is always at the left, for the bars and for what stands below them
        Canvas(Modifier.fillMaxWidth().height(Sizes.Chart + Sizes.Space1 + letters)) {
            val floor = Sizes.Chart.toPx()
            val bar = (place * SHARE).coerceAtMost(Sizes.Space3.toPx())
            months.forEachIndexed { i, month ->
                if (month.cents <= 0) return@forEachIndexed
                val height = (floor * month.cents / most).coerceAtLeast(Sizes.Line.toPx())
                // Without gaps the edges are whole dots of the screen: between two halves of a dot a line would be seen
                val start = if (many) round(i * place) else i * place + (place - bar) / 2
                val end = if (many) round((i + 1) * place) else start + bar
                drawRect(ink, Offset(start, floor - height), Size(end - start, height))
            }
            drawLine(line, Offset(0f, floor), Offset(size.width, floor))
            for (text in below) drawText(text.text, quiet, Offset(text.start, floor + Sizes.Space1.toPx()))
        }
    }
}

private fun firstThatFits(
    steps: List<Int>,
    gap: Float,
    every: (step: Int) -> List<Below>,
): List<Below> =
    steps
        .map(every)
        .firstOrNull { row ->
            row.isNotEmpty() && row.zipWithNext().all { (a, b) -> a.start + a.text.size.width + gap <= b.start }
        }.orEmpty()
