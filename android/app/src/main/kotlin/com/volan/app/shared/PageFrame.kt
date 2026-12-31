package com.volan.app.shared

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.theme.Sizes

/**
 * The frame of every page: its title, the way back, and room for the notch, the bars of Android and the keyboard.
 *
 * All of it scrolls, also the title: with large letters a fixed one would take half of the phone. A long list gives its
 * entries with `items`, so that only the visible ones are drawn.
 *
 * @param above a line over the title that is no heading, such as the name of the app before somebody is signed in
 * @param onBack only where a page lies above this one; the page also hands it to `BackHandler` when the gesture has to do more
 */
@Composable
fun PageFrame(
    title: String,
    modifier: Modifier = Modifier,
    above: String? = null,
    onBack: (() -> Unit)? = null,
    content: LazyListScope.() -> Unit,
) {
    Surface(modifier.fillMaxSize()) {
        Box(Modifier.windowInsetsPadding(WindowInsets.safeDrawing), Alignment.TopCenter) {
            LazyColumn(
                modifier = Modifier.widthIn(max = Sizes.Reading).fillMaxSize(),
                contentPadding = PaddingValues(Sizes.Space2),
                verticalArrangement = Arrangement.spacedBy(Sizes.Space2),
            ) {
                if (onBack != null) {
                    item {
                        // Nearer to the edge, so that the arrow stands above the title
                        IconButton(
                            onBack,
                            Modifier.offset(x = -Sizes.Space1),
                        ) { Icon(painterResource(R.drawable.ic_back), stringResource(R.string.back)) }
                    }
                }
                if (above != null) {
                    item { Text(above, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.titleLarge) }
                }
                item { Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium) }
                content()
            }
        }
    }
}
