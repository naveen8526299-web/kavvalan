package app.kaaval.core.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object KaavalColors {
    val Navy = Color(0xFF101D35)
    val SecondaryNavy = Color(0xFF182943)
    val Teal = Color(0xFF087E83)
    val Mint = Color(0xFF62D4C8)
    val WarmIvory = Color(0xFFF7F8F5)
    val White = Color(0xFFFFFFFF)
    val Slate = Color(0xFFE7ECEF)
    val TextPrimary = Color(0xFF172438)
    val TextSecondary = Color(0xFF64748B)
    val Amber = Color(0xFFD99A32)
    val Danger = Color(0xFFC94C50)
    val Success = Color(0xFF23845B)
}

private val LightColors = lightColorScheme(
    primary = KaavalColors.Teal,
    onPrimary = Color.White,
    secondary = KaavalColors.Navy,
    onSecondary = Color.White,
    tertiary = KaavalColors.Mint,
    background = KaavalColors.WarmIvory,
    onBackground = KaavalColors.TextPrimary,
    surface = KaavalColors.White,
    onSurface = KaavalColors.TextPrimary,
    surfaceVariant = KaavalColors.Slate,
    onSurfaceVariant = KaavalColors.TextSecondary,
    error = KaavalColors.Danger,
    onError = Color.White
)

private val DarkColors = darkColorScheme(
    primary = KaavalColors.Mint,
    onPrimary = KaavalColors.Navy,
    secondary = KaavalColors.Teal,
    onSecondary = Color.White,
    background = KaavalColors.Navy,
    onBackground = Color(0xFFF1F5F9),
    surface = KaavalColors.SecondaryNavy,
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF1E3252),
    onSurfaceVariant = Color(0xFFA6B4C7),
    error = KaavalColors.Danger,
    onError = Color.White
)

private fun buildTypography(largeText: Boolean): Typography {
    val scale = if (largeText) 1.18f else 1.0f
    return Typography(
        headlineMedium = TextStyle(
            fontSize = (26 * scale).sp,
            fontWeight = FontWeight.ExtraBold,
            lineHeight = (32 * scale).sp
        ),
        titleLarge = TextStyle(
            fontSize = (20 * scale).sp,
            fontWeight = FontWeight.Bold,
            lineHeight = (26 * scale).sp
        ),
        titleMedium = TextStyle(
            fontSize = (16 * scale).sp,
            fontWeight = FontWeight.SemiBold,
            lineHeight = (22 * scale).sp
        ),
        bodyMedium = TextStyle(
            fontSize = (14 * scale).sp,
            lineHeight = (21 * scale).sp
        ),
        labelLarge = TextStyle(
            fontSize = (13 * scale).sp,
            fontWeight = FontWeight.SemiBold
        )
    )
}

@Composable
fun KaavalTheme(
    darkTheme: Boolean = false,
    largeText: Boolean = false,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = buildTypography(largeText),
        content = content
    )
}
