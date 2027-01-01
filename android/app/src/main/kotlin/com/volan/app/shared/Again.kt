package com.volan.app.shared

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import com.volan.app.R
import com.volan.app.theme.Sizes

/**
 * Reading a page again.
 *
 * @param running whether it is read now
 */
class Again(
    val running: Boolean,
    val read: () -> Unit,
)

/** Pulling down reads again. A screen reader cannot pull, so it gets an action. Material would use the accent and a shadow. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun PullToReadAgain(
    again: Again?,
    content: @Composable BoxScope.() -> Unit,
) {
    if (again == null) {
        Box(contentAlignment = Alignment.TopCenter, content = content)
        return
    }
    val pulled = rememberPullToRefreshState()
    val action = stringResource(R.string.read_again)
    val running = stringResource(R.string.reading_again)
    PullToRefreshBox(
        isRefreshing = again.running,
        onRefresh = again.read,
        modifier =
            Modifier.semantics {
                customActions =
                    listOf(
                        CustomAccessibilityAction(action) {
                            again.read()
                            true
                        },
                    )
            },
        state = pulled,
        contentAlignment = Alignment.TopCenter,
        indicator = {
            PullToRefreshDefaults.IndicatorBox(
                state = pulled,
                isRefreshing = again.running,
                modifier = Modifier.align(Alignment.TopCenter),
                shape = CircleShape,
                containerColor = MaterialTheme.colorScheme.surfaceContainer,
                elevation = Dp.Hairline,
            ) {
                val inside = Modifier.padding(Sizes.Space1)
                val colour = MaterialTheme.colorScheme.onSurface
                if (again.running) {
                    CircularProgressIndicator(
                        inside.semantics {
                            contentDescription = running
                            liveRegion = LiveRegionMode.Polite
                        },
                        color = colour,
                    )
                } else {
                    CircularProgressIndicator({ pulled.distanceFraction.coerceIn(0f, 1f) }, inside, color = colour)
                }
            }
        },
        content = content,
    )
}
