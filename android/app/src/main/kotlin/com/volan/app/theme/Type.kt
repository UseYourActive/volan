package com.volan.app.theme

import androidx.annotation.FontRes
import androidx.compose.material3.Typography
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.volan.app.R

/** One file holds every weight. */
@OptIn(ExperimentalTextApi::class)
private fun lettersOf(
    @FontRes file: Int,
) = FontFamily(
    listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold).map {
        Font(file, it, variationSettings = FontVariation.Settings(FontVariation.weight(it.weight)))
    },
)

internal val SofiaSans = lettersOf(R.font.sofia_sans)

/** Only for the one large number of a page. */
internal val SofiaSansSemiCondensed = lettersOf(R.font.sofia_sans_semi_condensed)

private val material = Typography()

/** The sizes of the web client by the same names, also those that no page uses yet. Nothing is smaller than 14 sp. */
internal val Letters =
    Typography(
        displayLarge =
            material.displayLarge.inSofiaSans().copy(
                fontFamily = SofiaSansSemiCondensed,
                fontWeight = FontWeight.SemiBold,
                fontSize = 64.sp,
                lineHeight = 64.sp,
            ),
        displayMedium = material.displayMedium.inSofiaSans(),
        displaySmall = material.displaySmall.inSofiaSans(),
        headlineLarge = material.headlineLarge.inSofiaSans(),
        headlineMedium = material.headlineMedium.inSofiaSans().copy(fontWeight = FontWeight.Medium),
        headlineSmall = material.headlineSmall.inSofiaSans(),
        titleLarge = material.titleLarge.inSofiaSans().copy(fontWeight = FontWeight.Medium),
        titleMedium = material.titleMedium.inSofiaSans(),
        titleSmall = material.titleSmall.inSofiaSans(),
        bodyLarge = material.bodyLarge.inSofiaSans(),
        bodyMedium = material.bodyMedium.inSofiaSans(),
        bodySmall = material.bodySmall.inSofiaSans().least(),
        labelLarge = material.labelLarge.inSofiaSans(),
        labelMedium = material.labelMedium.inSofiaSans().least(),
        labelSmall = material.labelSmall.inSofiaSans().least(),
    )

/** With digits of equal width. The spaces between letters that Material adds are made for other letters; the web client has none. */
private fun TextStyle.inSofiaSans() = copy(fontFamily = SofiaSans, fontFeatureSettings = "tnum", letterSpacing = 0.sp)

private fun TextStyle.least() = copy(fontSize = 14.sp, lineHeight = 20.sp)
