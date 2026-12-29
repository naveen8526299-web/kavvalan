package app.kaaval.feature.analysis

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.kaaval.core.components.RiskBadge
import app.kaaval.core.components.RiskGauge
import app.kaaval.core.components.riskColorFor
import app.kaaval.core.theme.KaavalColors
import app.kaaval.domain.model.AppLanguage
import app.kaaval.domain.model.ClaimConsistency
import app.kaaval.domain.model.ProcessingMode
import app.kaaval.domain.model.AnalysisResult

@Composable
fun AnalysisResultScreen(
    result: AnalysisResult,
    language: AppLanguage,
    onSpeak: (String) -> Unit,
    onStopVoice: () -> Unit,
    onCheckAnother: () -> Unit
) {
    val summary = when (language) {
        AppLanguage.TAMIL -> result.summaryTa
        AppLanguage.TANGLISH -> result.summaryTanglish
        AppLanguage.ENGLISH -> result.summaryEn
    }
    val rec = when (language) {
        AppLanguage.TAMIL -> result.recommendationTa
        AppLanguage.TANGLISH -> result.recommendationTanglish
        AppLanguage.ENGLISH -> result.recommendationEn
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    RiskBadge(
                        label = if (result.processingMode == ProcessingMode.OFFLINE_LOCAL)
                            "Offline Local Check (${result.measuredLatencyMs} ms)"
                        else
                            "Online Backend Check (${result.measuredLatencyMs} ms)",
                        color = if (result.processingMode == ProcessingMode.OFFLINE_LOCAL) KaavalColors.Success else KaavalColors.Teal
                    )
                    RiskGauge(score = result.riskScore, tier = result.riskTier)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { onSpeak("$summary $rec") }) {
                            Icon(Icons.Rounded.VolumeUp, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text("Listen")
                        }
                        OutlinedButton(onClick = onStopVoice) {
                            Text("Stop")
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Action Detected (Engine 1)", style = MaterialTheme.typography.labelLarge, color = KaavalColors.TextSecondary)
                    Text(
                        when (language) {
                            AppLanguage.TAMIL -> result.paymentAction.labelTa
                            AppLanguage.TANGLISH -> result.paymentAction.labelTanglish
                            AppLanguage.ENGLISH -> result.paymentAction.labelEn
                        },
                        style = MaterialTheme.typography.titleMedium
                    )
                    HorizontalDivider()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Claim Consistency (Engine 2)", style = MaterialTheme.typography.labelLarge, color = KaavalColors.TextSecondary)
                        RiskBadge(
                            label = result.claimConsistency.name,
                            color = when (result.claimConsistency) {
                                ClaimConsistency.MISMATCH -> KaavalColors.Danger
                                ClaimConsistency.CONSISTENT -> KaavalColors.Success
                                ClaimConsistency.UNCLEAR -> KaavalColors.Amber
                            }
                        )
                    }
                    Text(
                        when (language) {
                            AppLanguage.TAMIL -> result.consistencyTa
                            AppLanguage.TANGLISH -> result.consistencyTanglish
                            AppLanguage.ENGLISH -> result.consistencyEn
                        },
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("English Explanation", style = MaterialTheme.typography.labelLarge, color = KaavalColors.Teal)
                    Text(result.summaryEn, style = MaterialTheme.typography.bodyMedium)
                    Text(result.recommendationEn, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    HorizontalDivider()
                    Text("தமிழ் விளக்கம்", style = MaterialTheme.typography.labelLarge, color = KaavalColors.Teal)
                    Text(result.summaryTa, style = MaterialTheme.typography.bodyMedium)
                    Text(result.recommendationTa, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }

        if (result.indicators.isNotEmpty()) {
            item { Text("Security Evidence (${result.indicators.size})", style = MaterialTheme.typography.titleMedium) }
            items(result.indicators) { ind ->
                Card(shape = RoundedCornerShape(12.dp)) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(ind.label, fontWeight = FontWeight.SemiBold)
                            Text("+${ind.weight}", color = riskColorFor(result.riskTier), fontWeight = FontWeight.Bold)
                        }
                        Text(ind.explanationEn, style = MaterialTheme.typography.bodySmall)
                        Text(ind.explanationTa, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Facts vs Unknowns", style = MaterialTheme.typography.titleMedium)
                    result.detectedFacts.forEach { Text("• Fact: $it", style = MaterialTheme.typography.bodySmall) }
                    result.unknownInformation.forEach { Text("• Unknown: $it", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
            }
        }

        item {
            Button(
                onClick = onCheckAnother,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
            ) { Text("Check Another Payment") }
        }
    }
}
