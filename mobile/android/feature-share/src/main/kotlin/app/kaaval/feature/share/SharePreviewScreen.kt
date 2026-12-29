package app.kaaval.feature.share

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.kaaval.domain.model.InputKind
import app.kaaval.security.ShareInputValidator

/**
 * Preview & explicit consent screen shown when content arrives from
 * Android Sharesheet (WhatsApp, SMS, Gmail, browser URLs, or QR images).
 */
@Composable
fun SharePreviewScreen(
    initialContent: String,
    detectedMime: String,
    onConfirmAnalyze: (text: String, kind: InputKind, allowOnline: Boolean) -> Unit,
    onDiscard: () -> Unit
) {
    var editable by remember(initialContent) { mutableStateOf(ShareInputValidator.sanitizeSharedText(initialContent)) }
    var allowOnline by remember { mutableStateOf(false) }

    val inferredKind = remember(editable) {
        when {
            editable.startsWith("upi://", ignoreCase = true) -> InputKind.UPI_URI
            editable.startsWith("http://", ignoreCase = true) || editable.startsWith("https://", ignoreCase = true) -> InputKind.URL
            else -> InputKind.MESSAGE
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Shared to KAAVAL", style = MaterialTheme.typography.headlineMedium)
        Text(
            "MIME: $detectedMime · Review or edit before analysis. Nothing is uploaded online without your confirmation.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        OutlinedTextField(
            value = editable,
            onValueChange = { if (it.length <= ShareInputValidator.MAX_TEXT_LENGTH) editable = it },
            label = { Text("Shared Content Preview") },
            modifier = Modifier.fillMaxWidth().heightIn(min = 160.dp),
            maxLines = 8
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Send to backend for online checks", style = MaterialTheme.typography.bodyMedium)
            Switch(checked = allowOnline, onCheckedChange = { allowOnline = it })
        }

        Button(
            onClick = { onConfirmAnalyze(editable, inferredKind, allowOnline) },
            enabled = editable.isNotBlank(),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
        ) {
            Text(if (allowOnline) "Confirm & Analyse Online" else "Analyse Locally (Offline)")
        }

        OutlinedButton(
            onClick = onDiscard,
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
        ) {
            Text("Remove & Cancel")
        }
    }
}
