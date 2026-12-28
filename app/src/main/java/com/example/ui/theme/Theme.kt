package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class KhoonSetuSemanticColors(
    val brand: Color,
    val onBrand: Color,
    val brandSoft: Color,
    val action: Color,
    val onAction: Color,
    val actionSoft: Color,
    val safe: Color,
    val onSafe: Color,
    val safeSoft: Color,
    val urgent: Color,
    val onUrgent: Color,
    val urgentSoft: Color,
    val mutedText: Color,
    val borderSubtle: Color,
)

private val LightSemanticColors = KhoonSetuSemanticColors(
    brand = BrandMaroonLight,
    onBrand = PureWhite,
    brandSoft = BrandSoftLight,
    action = ActionRedLight,
    onAction = PureWhite,
    actionSoft = ActionSoftLight,
    safe = SafeTealLight,
    onSafe = PureWhite,
    safeSoft = SafeSoftLight,
    urgent = UrgentOrangeLight,
    onUrgent = PureWhite,
    urgentSoft = UrgentSoftLight,
    mutedText = TextMutedLight,
    borderSubtle = OutlineLight,
)

private val DarkSemanticColors = KhoonSetuSemanticColors(
    brand = BrandRoseDark,
    onBrand = DeepInkOnLightAccent,
    brandSoft = BrandSoftDark,
    action = ActionCoralDark,
    onAction = DeepInkOnLightAccent,
    actionSoft = ActionSoftDark,
    safe = SafeMintDark,
    onSafe = DeepInkOnLightAccent,
    safeSoft = SafeSoftDark,
    urgent = UrgentPeachDark,
    onUrgent = DeepInkOnLightAccent,
    urgentSoft = UrgentSoftDark,
    mutedText = TextMutedDark,
    borderSubtle = OutlineDark,
)

val LocalSemanticColors = staticCompositionLocalOf { LightSemanticColors }

val MaterialTheme.semantic: KhoonSetuSemanticColors
    @Composable get() = LocalSemanticColors.current

private val LightColors = lightColorScheme(
    primary = BrandMaroonLight,
    onPrimary = PureWhite,
    primaryContainer = BrandSoftLight,
    onPrimaryContainer = BrandMaroonLight,
    secondary = SafeTealLight,
    onSecondary = PureWhite,
    secondaryContainer = SafeSoftLight,
    onSecondaryContainer = SafeTealLight,
    tertiary = UrgentOrangeLight,
    onTertiary = PureWhite,
    tertiaryContainer = UrgentSoftLight,
    onTertiaryContainer = UrgentOrangeLight,
    background = BackgroundLight,
    onBackground = TextPrimaryLight,
    surface = SurfaceLight,
    onSurface = TextPrimaryLight,
    surfaceVariant = SurfaceVariantLight,
    onSurfaceVariant = TextMutedLight,
    surfaceContainerLowest = SurfaceLight,
    surfaceContainerLow = SurfaceLight,
    surfaceContainer = SurfaceVariantLight,
    outline = OutlineStrongLight,
    outlineVariant = OutlineLight,
    error = ActionRedLight,
    onError = PureWhite,
    errorContainer = ActionSoftLight,
    onErrorContainer = ActionRedLight,
)

private val DarkColors = darkColorScheme(
    primary = BrandRoseDark,
    onPrimary = DeepInkOnLightAccent,
    primaryContainer = BrandSoftDark,
    onPrimaryContainer = BrandRoseDark,
    secondary = SafeMintDark,
    onSecondary = DeepInkOnLightAccent,
    secondaryContainer = SafeSoftDark,
    onSecondaryContainer = SafeMintDark,
    tertiary = UrgentPeachDark,
    onTertiary = DeepInkOnLightAccent,
    tertiaryContainer = UrgentSoftDark,
    onTertiaryContainer = UrgentPeachDark,
    background = BackgroundDark,
    onBackground = TextPrimaryDark,
    surface = SurfaceDark,
    onSurface = TextPrimaryDark,
    surfaceVariant = SurfaceVariantDark,
    onSurfaceVariant = TextMutedDark,
    surfaceContainerLowest = BackgroundDark,
    surfaceContainerLow = SurfaceDark,
    surfaceContainer = SurfaceVariantDark,
    outline = OutlineStrongDark,
    outlineVariant = OutlineDark,
    error = ActionCoralDark,
    onError = DeepInkOnLightAccent,
    errorContainer = ActionSoftDark,
    onErrorContainer = ActionCoralDark,
)

private val KhoonSetuShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun KhoonSetuTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColors else LightColors
    val semanticColors = if (darkTheme) DarkSemanticColors else LightSemanticColors
    CompositionLocalProvider(LocalSemanticColors provides semanticColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = KhoonSetuTypography,
            shapes = KhoonSetuShapes,
            content = content
        )
    }
}
