package app.kaaval.core.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.kaaval.core.theme.KaavalColors
import app.kaaval.domain.model.RiskTier

fun riskColorFor(tier: RiskTier): Color = when (tier) {
    RiskTier.HIGH -> KaavalColors.Danger
    RiskTier.SUSPICIOUS -> KaavalColors.Amber
    RiskTier.LOW -> KaavalColors.Success
}

@Composable
fun RiskGauge(score: Int, tier: RiskTier, modifier: Modifier = Modifier) {
    val clamped = score.coerceIn(0, 100)
    val color = riskColorFor(tier)

    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = modifier) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(164.dp)) {
            Canvas(modifier = Modifier.fillMaxSize().padding(12.dp)) {
                val stroke = Stroke(width = 14.dp.toPx(), cap = StrokeCap.Round)
                val arcSize = Size(size.width, size.height)
                drawArc(
                    color = color.copy(alpha = 0.16f),
                    startAngle = 135f,
                    sweepAngle = 270f,
                    useCenter = false,
                    topLeft = Offset.Zero,
                    size = arcSize,
                    style = stroke
                )
                drawArc(
                    color = color,
                    startAngle = 135f,
                    sweepAngle = 270f * (clamped / 100f),
                    useCenter = false,
                    topLeft = Offset.Zero,
                    size = arcSize,
                    style = stroke
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "$clamped",
                    fontSize = 36.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "of 100",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(6.dp))
                Box(
                    modifier = Modifier
                        .background(color.copy(alpha = 0.14f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 10.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = tier.displayLabel,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = color
                    )
                }
            }
        }
        Text(
            text = "Illustrative heuristic index · Not a probability",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
fun RiskBadge(label: String, color: Color) {
    Box(
        modifier = Modifier
            .background(color.copy(alpha = 0.14f), RoundedCornerShape(999.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(text = label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = color)
    }
}
