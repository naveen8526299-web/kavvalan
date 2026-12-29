package app.kaaval.feature.family

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.kaaval.domain.model.GuardianAlert
import app.kaaval.domain.model.TrustedContact

@Composable
fun FamilyGuardianScreen(
    contacts: List<TrustedContact>,
    alerts: List<GuardianAlert>,
    onAddContact: (TrustedContact) -> Unit,
    onRemoveContact: (Long) -> Unit,
    onSimulateAlert: (TrustedContact, String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var contactInfo by remember { mutableStateOf("") }
    var relationship by remember { mutableStateOf("Family Member") }
    var consentPreview by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Family Guardian", style = MaterialTheme.typography.headlineMedium)
            Text(
                "Simulated advisory alerts only. Family members cannot remotely block real UPI transactions inside Google Pay, PhonePe, or Paytm.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        item {
            Card(shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Add Trusted Contact", style = MaterialTheme.typography.titleMedium)
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = contactInfo, onValueChange = { contactInfo = it }, label = { Text("Phone or Email") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = relationship, onValueChange = { relationship = it }, label = { Text("Relationship") }, modifier = Modifier.fillMaxWidth())
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Consent to share redacted preview", style = MaterialTheme.typography.bodySmall)
                        Switch(checked = consentPreview, onCheckedChange = { consentPreview = it })
                    }
                    Button(
                        enabled = name.isNotBlank() && contactInfo.isNotBlank(),
                        onClick = {
                            onAddContact(
                                TrustedContact(
                                    name = name.trim(),
                                    phoneOrEmail = contactInfo.trim(),
                                    relationship = relationship.trim().ifEmpty { "Family Member" },
                                    consentSharePreview = consentPreview
                                )
                            )
                            name = ""
                            contactInfo = ""
                        },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                    ) { Text("Save Trusted Contact") }
                }
            }
        }

        if (contacts.isNotEmpty()) {
            item { Text("Trusted Contacts (${contacts.size})", style = MaterialTheme.typography.titleMedium) }
            items(contacts, key = { it.id }) { contact ->
                Card(shape = RoundedCornerShape(14.dp)) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${contact.name} (${contact.relationship})", style = MaterialTheme.typography.titleMedium)
                        Text(contact.phoneOrEmail, style = MaterialTheme.typography.bodySmall)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onSimulateAlert(contact, "STOP") }) { Text("Simulate STOP") }
                            OutlinedButton(onClick = { onSimulateAlert(contact, "VERIFY") }) { Text("VERIFY") }
                            TextButton(onClick = { onRemoveContact(contact.id) }) { Text("Remove") }
                        }
                    }
                }
            }
        }

        if (alerts.isNotEmpty()) {
            item { Text("Alert History (${alerts.size})", style = MaterialTheme.typography.titleMedium) }
            items(alerts, key = { it.id }) { alert ->
                Card(shape = RoundedCornerShape(12.dp)) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${alert.alertType} → ${alert.contactName} (${alert.status})", style = MaterialTheme.typography.labelLarge)
                        Text(alert.summary, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}
