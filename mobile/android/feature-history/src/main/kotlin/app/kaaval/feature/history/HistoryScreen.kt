package app.kaaval.feature.history

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.kaaval.core.components.RiskBadge
import app.kaaval.core.components.riskColorFor
import app.kaaval.domain.model.AnalysisResult

@Composable
fun HistoryScreen(
    items: List<AnalysisResult>,
    onClearAll: () -> Unit
) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Scan History", style = MaterialTheme.typography.headlineMedium)
            if (items.isNotEmpty()) {
                TextButton(onClick = onClearAll) { Text("Clear") }
            }
        }

        if (items.isEmpty()) {
            Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                Text(
                    "No scans saved yet. Share or scan a suspicious message to keep a redacted record here.",
                    modifier = Modifier.padding(20.dp),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(items, key = { it.id }) { item ->
                    Card(shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(item.inputKind.name, style = MaterialTheme.typography.labelLarge)
                                RiskBadge("${item.riskScore}/100 · ${item.riskTier.displayLabel}", riskColorFor(item.riskTier))
                            }
                            Text(item.rawPreviewRedacted, maxLines = 2, style = MaterialTheme.typography.bodySmall)
                            Text(
                                "${item.paymentAction.labelEn} · ${item.claimConsistency.name}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}
