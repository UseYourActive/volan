package com.volan.app.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider

private val Corner = RoundedCornerShape(Sizes.Round)

/** One corner for everything. The buttons of Material ask nobody, so shared/Buttons.kt gives it to them. */
private val Corners = Shapes(extraSmall = Corner, small = Corner, medium = Corner, large = Corner, extraLarge = Corner)

/** The look of the whole app. The colours never come from the wallpaper: the app looks like the web client on every phone. */
@Composable
fun AppTheme(content: @Composable () -> Unit) {
    val colours = if (isSystemInDarkTheme()) DarkColours else LightColours
    MaterialTheme(colorScheme = colours, typography = Letters, shapes = Corners) {
        val marked = TextSelectionColors(handleColor = colours.onSurface, backgroundColor = colours.outlineVariant)
        CompositionLocalProvider(LocalTextSelectionColors provides marked, content = content)
    }
}
