package com.volan.app.shared

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.volan.app.theme.Sizes

/** There is nothing, and the server said so. The [text] says what to do now; the button does it when it can be done here. */
@Composable
fun Empty(
    text: String,
    modifier: Modifier = Modifier,
    action: String? = null,
    onAction: () -> Unit = {},
) {
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Sizes.Space2)) {
        Text(text)
        if (action != null) Button(onAction) { Text(action) }
    }
}
