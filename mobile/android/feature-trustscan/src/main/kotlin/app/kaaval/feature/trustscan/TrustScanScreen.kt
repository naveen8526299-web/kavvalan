package app.kaaval.feature.trustscan

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.kaaval.domain.model.MerchantTrustReport
import app.kaaval.domain.model.TrustStatus

private object TrustPalette {
    val Navy = Color(0xFF10233F)
    val Teal = Color(0xFF087E83)
    val Mint = Color(0xFF65E5CF)
    val LocationBlue = Color(0xFF2864D7)
    val Violet = Color(0xFF8B63D9)
    val Amber = Color(0xFFE6A23C)
    val Red = Color(0xFFD94E58)
}

private fun statusColor(status: TrustStatus): Color = when (status) {
    TrustStatus.VERIFIED, TrustStatus.MATCHED -> TrustPalette.Teal
    TrustStatus.PARTIALLY_VERIFIED -> TrustPalette.Amber
    TrustStatus.MISMATCH, TrustStatus.SUSPICIOUS -> TrustPalette.Red
    TrustStatus.UNKNOWN -> TrustPalette.Violet
    TrustStatus.UNVERIFIED -> Color(0xFF64748B)
}

/**
 * Colourful KAAVAL 2.0 Merchant Trust Report screen.
 * Displays 6 independent verification statuses — never one misleading trust score.
 */
@Composable
fun TrustScanReportScreen(
    report: MerchantTrustReport,
    onRequestUpiHandoff: (upiId: String, name: String?, amount: String?, currency: String) -> Unit,
    onScanAnother: () -> Unit
) {
    var showHandoffConfirm by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(colors = CardDefaults.cardColors(containerColor = TrustPalette.Navy), shape = RoundedCornerShape(20.dp)) {
                Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("KAAVAL 2.0 · Merchant Trust Report", color = TrustPalette.Mint, style = MaterialTheme.typography.labelLarge)
                    Text(
                        report.profile.verifiedBeneficiaryName ?: report.profile.encodedDisplayName ?: "Awaiting real merchant lookup",
                        color = Color.White,
                        style = MaterialTheme.typography.headlineMedium
                    )
                    Text(
                        "${report.profile.upiId ?: "No VPA"} · ${if (report.profile.isVerifiedPaymentMerchant) "Verified Merchant" else "Not independently verified"}",
                        color = Color(0xFFCBD5E1),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }

        if (report.criticalWarning) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = TrustPalette.Red.copy(alpha = 0.14f)), shape = RoundedCornerShape(14.dp)) {
                    Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(Icons.Rounded.Warning, contentDescription = null, tint = TrustPalette.Red)
                        Text("Critical mismatch or warning detected. Stop and verify independently.", color = TrustPalette.Red, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        items(report.checks, key = { it.key }) { check ->
            val badgeCol = statusColor(check.status)
            Card(shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(check.title, fontWeight = FontWeight.Bold)
                        Box(
                            modifier = Modifier
                                .background(badgeCol.copy(alpha = 0.14f), RoundedCornerShape(999.dp))
                                .padding(horizontal = 10.dp, vertical = 3.dp)
                        ) {
                            Text(check.status.name.replace('_', ' '), color = badgeCol, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                        }
                    }
                    Text(check.detail, style = MaterialTheme.typography.bodySmall)
                    Text("Source: ${check.source}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }

        if (report.mismatches.isNotEmpty()) {
            item { Text("Payment Mismatches & Notices", style = MaterialTheme.typography.titleMedium) }
            items(report.mismatches) { m ->
                Card(shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Text("${m.severity.uppercase()}: ${m.message}", modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        item {
            if (report.handoffAllowed && report.profile.upiId != null) {
                Button(
                    onClick = { showHandoffConfirm = true },
                    colors = ButtonDefaults.buttonColors(containerColor = TrustPalette.Teal),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                ) {
                    Icon(Icons.Rounded.OpenInNew, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Review & Open UPI App")
                }
                Spacer(Modifier.height(8.dp))
            }
            OutlinedButton(
                onClick = onScanAnother,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
            ) {
                Text("Scan Another Shop")
            }
        }
    }

    if (showHandoffConfirm) {
        AlertDialog(
            onDismissRequest = { showHandoffConfirm = false },
            title = { Text("Confirm Before Opening UPI App") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("UPI ID: ${report.profile.upiId}")
                    Text("Encoded name (unverified): ${report.profile.encodedDisplayName ?: "—"}")
                    Text("Amount: ${report.profile.amount?.let { "${report.profile.currency} $it" } ?: "Open"}")
                    Text(report.handoffWarning, style = MaterialTheme.typography.bodySmall, color = TrustPalette.Red)
                }
            },
            confirmButton = {
                Button(onClick = {
                    showHandoffConfirm = false
                    onRequestUpiHandoff(
                        report.profile.upiId.orEmpty(),
                        report.profile.encodedDisplayName,
                        report.profile.amount,
                        report.profile.currency
                    )
                }) { Text("Open UPI App") }
            },
            dismissButton = {
                TextButton(onClick = { showHandoffConfirm = false }) { Text("Cancel") }
            }
        )
    }
}
