package com.volan.app.theme

import androidx.compose.ui.unit.dp

/** Every distance and height, with the names and values of the web client (`--space-1` to `--space-4`, `--round`, `--reading`). */
object Sizes {
    val Space1 = 8.dp
    val Space2 = 16.dp
    val Space3 = 24.dp
    val Space4 = 40.dp

    /** From the edge of the phone to everything that is read. */
    val Edge = Space3
    val Round = 4.dp

    /** The border of an open list. */
    val Line = 1.dp

    /** The stripe at the start of a row that stands out, and the dots of the year ahead. */
    val Mark = 3.dp
    val Dot = 10.dp

    /** The widest a line of text gets, for a phone that lies on its side. */
    val Reading = 640.dp

    /** The least height of everything to press. Android asks for 48, the web client for 40. */
    val Touch = 48.dp
}
