package app.kaaval.feature.settings

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.kaaval.domain.model.AppLanguage

@Composable
fun SettingsScreen(
    language: AppLanguage,
    darkTheme: Boolean,
    largeText: Boolean,
    allowOnline: Boolean,
    voiceRate: Float,
    onLanguageChange: (AppLanguage) -> Unit,
    onDarkThemeChange: (Boolean) -> Unit,
    onLargeTextChange: (Boolean) -> Unit,
    onAllowOnlineChange: (Boolean) -> Unit,
    onVoiceRateChange: (Float) -> Unit,
    onRefreshCache: () -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Text("Settings & Privacy", style = MaterialTheme.typography.headlineMedium) }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Language", style = MaterialTheme.typography.titleMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AppLanguage.entries.forEach { lang ->
                            FilterChip(
                                selected = language == lang,
                                onClick = { onLanguageChange(lang) },
                                label = { Text(lang.label) }
                            )
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    ToggleRow("Dark Mode", darkTheme, onDarkThemeChange)
                    HorizontalDivider()
                    ToggleRow("Large Text (Elderly Accessibility)", largeText, onLargeTextChange)
                    HorizontalDivider()
                    ToggleRow("Allow Online Backend Checks", allowOnline, onAllowOnlineChange)
                    HorizontalDivider()
                    Text("Voice Guardian Speed (${"%.2f".format(voiceRate)}x)", style = MaterialTheme.typography.bodyMedium)
                    Slider(value = voiceRate, onValueChange = onVoiceRateChange, valueRange = 0.7f..1.3f)
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Offline Scam Fingerprint Cache", style = MaterialTheme.typography.titleMedium)
                    Text("Stores SHA-256 hashes only (24h expiry). Absence from cache never means safe.", style = MaterialTheme.typography.bodySmall)
                    OutlinedButton(onClick = onRefreshCache, modifier = Modifier.fillMaxWidth()) {
                        Text("Update Cached Fingerprints")
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Privacy & Honest Disclaimers", style = MaterialTheme.typography.titleMedium)
                    Text("• No SMS reading, no notification spying, no Accessibility Service.", style = MaterialTheme.typography.bodySmall)
                    Text("• Never asks for UPI PINs, OTPs, or banking passwords.", style = MaterialTheme.typography.bodySmall)
                    Text("• Independent companion — cannot block third-party UPI apps.", style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium)
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
