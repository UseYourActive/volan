package com.volan.app.shared

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics

/** Says that something worked, or what the app did by itself. A screen reader says it after what it says now. */
@Composable
fun Told(text: String) = Text(text, Modifier.semantics { liveRegion = LiveRegionMode.Polite })
