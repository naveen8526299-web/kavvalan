package app.kaaval.feature.home

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.kaaval.core.theme.KaavalColors
import app.kaaval.domain.model.AppLanguage

@Composable
fun HomeScreen(
    language: AppLanguage,
    offlineAvailable: Boolean,
    guardianCount: Int,
    onCheckNow: () -> Unit,
    onScanQr: () -> Unit,
    onCheckClipboard: () -> Unit,
    onOpenFamily: () -> Unit,
    onOpenSafetyAcademy: () -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = KaavalColors.Navy),
                shape = RoundedCornerShape(20.dp)
            ) {
                Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Shield, contentDescription = null, tint = KaavalColors.Mint)
                        Text("KAAVAL காவல் · Guardian Active", color = KaavalColors.Mint, style = MaterialTheme.typography.labelLarge)
                    }
                    Text(
                        text = when (language) {
                            AppLanguage.TAMIL -> "பணம் செலுத்தும் முன், காவலிடம் கேளுங்கள்."
                            AppLanguage.TANGLISH -> "Pay panradhukku munnaadi, Kaaval kitta kelunga."
                            AppLanguage.ENGLISH -> "Before you pay, ask Kaaval."
                        },
                        color = KaavalColors.White,
                        style = MaterialTheme.typography.headlineMedium
                    )
                    Text(
                        text = "Check suspicious WhatsApp messages, payment links, UPI IDs, and QR codes before approving.",
                        color = KaavalColors.Slate.copy(alpha = 0.85f),
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Button(
                        onClick = onCheckNow,
                        colors = ButtonDefaults.buttonColors(containerColor = KaavalColors.Teal),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                    ) {
                        Icon(Icons.Rounded.Search, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("CHECK NOW", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        item {
            Text("Quick Actions", style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                QuickActionTile(
                    icon = Icons.Rounded.QrCodeScanner,
                    title = "Scan QR",
                    modifier = Modifier.weight(1f),
                    onClick = onScanQr
                )
                QuickActionTile(
                    icon = Icons.Rounded.ContentPasteSearch,
                    title = "Check Clipboard",
                    modifier = Modifier.weight(1f),
                    onClick = onCheckClipboard
                )
            }
            Spacer(Modifier.height(12.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                QuickActionTile(
                    icon = Icons.Rounded.Link,
                    title = "Check URL",
                    modifier = Modifier.weight(1f),
                    onClick = onCheckNow
                )
                QuickActionTile(
                    icon = Icons.Rounded.School,
                    title = "Safety Academy",
                    modifier = Modifier.weight(1f),
                    onClick = onOpenSafetyAcademy
                )
            }
        }

        item {
            Text("Your Protection", style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    StatusRow("Tamil + English + Tanglish", "Enabled")
                    HorizontalDivider()
                    StatusRow("Offline Analysis", if (offlineAvailable) "Available" else "Limited")
                    HorizontalDivider()
                    StatusRow("Family Guardian", if (guardianCount > 0) "$guardianCount trusted contact(s)" else "Not configured")
                }
            }
        }

        item {
            OutlinedButton(
                onClick = onOpenFamily,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.Groups, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Configure Family Guardian")
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = "KAAVAL is an independent payment safety companion — not an official NPCI, bank, or UPI app. It cannot block transactions inside Google Pay, PhonePe, or Paytm.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun QuickActionTile(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        modifier = modifier.heightIn(min = 84.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Text(title, style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
private fun StatusRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium)
        Text(value, style = MaterialTheme.typography.labelLarge, color = KaavalColors.Teal)
    }
}

@Composable
fun OnboardingScreen(onFinish: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(24.dp))
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Icon(Icons.Rounded.Shield, contentDescription = null, tint = KaavalColors.Teal, modifier = Modifier.size(64.dp))
            Text("Welcome to KAAVAL (காவல்)", style = MaterialTheme.typography.headlineMedium)
            Text(
                "One wrong tap can cost you. One smart check can protect you. Share any suspicious WhatsApp message, SMS, URL, or QR code to KAAVAL before paying.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Privacy Promise", style = MaterialTheme.typography.titleMedium)
                    Text("• Never reads WhatsApp or SMS in the background.", style = MaterialTheme.typography.bodySmall)
                    Text("• Never asks for your UPI PIN, OTP, or bank password.", style = MaterialTheme.typography.bodySmall)
                    Text("• Works offline with clear Tamil & English guidance.", style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        Button(
            onClick = onFinish,
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text("Get Started")
        }
    }
}
