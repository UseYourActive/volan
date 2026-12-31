package com.volan.app.shared

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.window.DialogProperties
import com.volan.app.theme.Sizes

/**
 * Asks before something is lost. Only [yes] does it; [no], the back gesture and a tap beside the question do not.
 *
 * @param text what is lost
 * @param yes repeats the action, such as "Delete the picture"; never "OK"
 */
@Composable
fun Confirm(
    title: String,
    text: String,
    yes: String,
    no: String,
    onYes: () -> Unit,
    onNo: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onNo,
        modifier = Modifier.padding(horizontal = Sizes.Space2),
        // Android would choose another width on each phone
        properties = DialogProperties(usePlatformDefaultWidth = false),
        title = { Text(title) },
        // With large letters it can be higher than the phone
        text = { Column(Modifier.verticalScroll(rememberScrollState())) { Text(text) } },
        confirmButton = { Button(onYes) { Text(yes) } },
        dismissButton = { TextButton(onNo) { Text(no) } },
    )
}
