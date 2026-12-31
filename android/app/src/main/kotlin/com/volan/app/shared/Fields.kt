package com.volan.app.shared

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.runtime.Composable

/** A field in which somebody writes has the colour of text. Material would give it the accent. */
@Composable
fun fieldColours() =
    OutlinedTextFieldDefaults.colors(
        cursorColor = MaterialTheme.colorScheme.onSurface,
        focusedBorderColor = MaterialTheme.colorScheme.onSurface,
        focusedLabelColor = MaterialTheme.colorScheme.onSurface,
    )
