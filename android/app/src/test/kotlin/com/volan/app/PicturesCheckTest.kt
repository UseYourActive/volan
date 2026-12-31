package com.volan.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** The pictures are only worth something when a text that is cut off is noticed. */
@RunWith(RobolectricTestRunner::class)
class PicturesCheckTest {
    private val part = PartRule()

    @get:Rule
    val picture = Pictures(Look.LARGE, part = part)

    @Test
    fun aTextThatIsCutOffIsNoticed() {
        part.show {
            Column {
                Text("fits")
                Text("in a box that is too low", Modifier.height(10.dp))
                Text("only one line of several words", Modifier.width(80.dp), maxLines = 1)
                Text("with dots at its end", Modifier.width(80.dp), maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("goes on without a break", Modifier.width(80.dp), softWrap = false)
                Box(Modifier.height(10.dp).clipToBounds()) { Text("behind an edge", Modifier.height(80.dp)) }
            }
        }
        assertEquals(
            listOf(
                "in a box that is too low",
                "only one line of several words",
                "with dots at its end",
                "goes on without a break",
                "behind an edge",
            ),
            picture.textsCutOff(),
        )
    }
}
