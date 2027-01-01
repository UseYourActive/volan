package com.volan.app.garage

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import com.volan.app.R
import com.volan.app.shared.Again
import com.volan.app.shared.Empty
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame

/** @param shown only its cars are used; null until they are asked for */
@Composable
internal fun ArchivedPage(
    shown: Home?,
    actions: HomeActions,
    onBack: () -> Unit,
    state: LazyListState = rememberLazyListState(),
) {
    val cars = shown?.cars
    val first = cars == null || (cars.all == null && cars.problem == null)
    BackHandler(onBack = onBack)
    PageFrame(
        stringResource(R.string.cars_archived),
        onBack = onBack,
        again = if (shown == null || first) null else Again(shown.reading, actions.again),
        // The place that was kept over a turn would be lost in a page that has no list yet
        state = if (first) rememberLazyListState() else state,
        rows = true,
    ) {
        if (shown == null || first) {
            item { Loading(stringResource(R.string.home_loading)) }
            return@PageFrame
        }
        notReadAgain(shown.cars.problem, shown.cars.readAt, actions.again)
        val all = shown.cars.all ?: return@PageFrame
        if (all.isEmpty()) item { Empty(stringResource(R.string.cars_archived_none)) } else carsOf(all, shown, actions)
    }
}
