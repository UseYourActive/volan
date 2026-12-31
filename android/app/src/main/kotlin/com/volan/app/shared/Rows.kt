package com.volan.app.shared

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import com.volan.app.theme.Sizes

/** The fine line between two rows. */
@Composable
fun FineLine() = HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

/**
 * A row of a list with a fine line above it, high enough to be pressed.
 *
 * @param modifier what the whole row does, such as `clickable`
 */
@Composable
fun ListRow(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Column {
        FineLine()
        Box(modifier.fillMaxWidth().heightIn(min = Sizes.Touch).padding(vertical = Sizes.Space1), Alignment.CenterStart) { content() }
    }
}

/**
 * Two texts at the two edges of a row. The second moves below the first when it needs more than half of the row, or when the first
 * would have to break a word beside it.
 */
@Composable
fun Sides(
    modifier: Modifier = Modifier,
    end: @Composable () -> Unit,
    start: @Composable () -> Unit,
) {
    Layout(
        content = {
            Box { start() }
            Box { end() }
        },
        modifier = modifier.fillMaxWidth(),
    ) { (first, second), constraints ->
        val width = constraints.maxWidth
        val free = Constraints(maxWidth = width)
        val right = second.measure(free)
        val rest = width - right.width - Sizes.Space2.roundToPx()
        val longestWord = first.minIntrinsicWidth(Constraints.Infinity)
        val beside = right.width <= width / 2 && (longestWord <= rest || longestWord > width)
        val left = first.measure(if (beside) Constraints(maxWidth = rest) else free)
        val height = if (beside) maxOf(left.height, right.height) else left.height + right.height
        layout(width, height) {
            left.placeRelative(0, if (beside) (height - left.height) / 2 else 0)
            if (beside) right.placeRelative(width - right.width, (height - right.height) / 2) else right.placeRelative(0, left.height)
        }
    }
}
