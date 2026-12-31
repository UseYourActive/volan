package com.volan.app.shared

import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor

/** The one main action of a page, and the only one in the accent. */
@Composable
fun MainButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) = Button(onClick, modifier, enabled, shape = MaterialTheme.shapes.small) { Text(text) }

/** A second action. Material would write it in the accent. */
@Composable
fun SecondButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) = OutlinedButton(
    onClick,
    modifier,
    enabled,
    shape = MaterialTheme.shapes.small,
    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.onSurface),
    border = ButtonDefaults.outlinedButtonBorder(enabled).copy(brush = SolidColor(MaterialTheme.colorScheme.outline)),
) { Text(text) }

/** A small action, and "no" in a question. */
@Composable
fun SmallButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    colour: Color = MaterialTheme.colorScheme.onSurface,
) = TextButton(
    onClick,
    modifier,
    enabled,
    shape = MaterialTheme.shapes.small,
    colors = ButtonDefaults.textButtonColors(contentColor = colour),
) { Text(text) }
