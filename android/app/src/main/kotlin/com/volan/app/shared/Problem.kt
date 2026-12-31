package com.volan.app.shared

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.theme.Sizes

/**
 * Says what happened and what to do, in the words of the person.
 *
 * @param number the number of the request: whoever is asked for help finds the logs with it
 * @param onAgain only where trying again can help
 */
@Composable
fun Problem(
    text: String,
    modifier: Modifier = Modifier,
    number: String? = null,
    onAgain: (() -> Unit)? = null,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(Sizes.Round),
        color = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer,
    ) {
        Column(Modifier.padding(Sizes.Space2), verticalArrangement = Arrangement.spacedBy(Sizes.Space1)) {
            Text(text, Modifier.semantics { liveRegion = LiveRegionMode.Assertive })
            if (number != null) Text(stringResource(R.string.problem_number, number), style = MaterialTheme.typography.bodySmall)
            if (onAgain != null) {
                TextButton(
                    onClick = onAgain,
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.onErrorContainer),
                ) { Text(stringResource(R.string.problem_again)) }
            }
        }
    }
}
