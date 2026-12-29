package app.kaaval.feature.scan

import android.content.ClipboardManager
import android.content.Context
import androidx.camera.core.*
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import app.kaaval.domain.model.InputKind
import app.kaaval.security.ShareInputValidator
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.util.concurrent.Executors

@Composable
fun ScanScreen(
    onRunAnalysis: (input: String, kind: InputKind, allowOnline: Boolean) -> Unit
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableIntStateOf(0) } // 0=Message, 1=URL, 2=UPI, 3=QR
    var textInput by remember { mutableStateOf("") }
    var allowOnline by remember { mutableStateOf(false) }
    var clipboardPreview by remember { mutableStateOf<String?>(null) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var cameraEnabled by remember { mutableStateOf(false) }
    var torchOn by remember { mutableStateOf(false) }

    val tabs = listOf("Message", "URL", "UPI ID", "QR Scan")

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Check Payment", style = MaterialTheme.typography.headlineMedium)
        Text(
            "Never enter your real UPI PIN, OTP, or bank password.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        TabRow(selectedTabIndex = selectedTab) {
            tabs.forEachIndexed { idx, label ->
                Tab(selected = selectedTab == idx, onClick = { selectedTab = idx }, text = { Text(label) })
            }
        }

        // Explicit user-initiated clipboard read (never continuous polling)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = {
                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    val clip = cm.primaryClip?.getItemAt(0)?.coerceToText(context)?.toString()
                    if (clip.isNullOrBlank()) {
                        statusMessage = "Clipboard is empty or inaccessible."
                    } else {
                        clipboardPreview = ShareInputValidator.sanitizeSharedText(clip)
                        statusMessage = null
                    }
                },
                modifier = Modifier.heightIn(min = 44.dp)
            ) {
                Icon(Icons.Rounded.ContentPasteSearch, contentDescription = null)
                Spacer(Modifier.width(6.dp))
                Text("Check Clipboard")
            }
            if (textInput.isNotBlank()) {
                TextButton(onClick = { textInput = ""; statusMessage = null }) {
                    Text("Clear")
                }
            }
        }

        clipboardPreview?.let { preview ->
            Card(shape = RoundedCornerShape(12.dp)) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Clipboard Preview (confirm before analysing)", style = MaterialTheme.typography.labelLarge)
                    Text(preview.take(240), style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            textInput = preview
                            clipboardPreview = null
                        }) { Text("Use Text") }
                        TextButton(onClick = { clipboardPreview = null }) { Text("Clear Preview") }
                    }
                }
            }
        }

        if (selectedTab == 3) {
            if (!cameraEnabled) {
                Button(
                    onClick = { cameraEnabled = true },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                ) {
                    Icon(Icons.Rounded.QrCodeScanner, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Start Camera QR Scanner")
                }
            } else {
                CameraQrPreview(
                    torchOn = torchOn,
                    onToggleTorch = { torchOn = !torchOn },
                    onDecoded = { payload ->
                        cameraEnabled = false
                        val kind = if (payload.startsWith("upi://", ignoreCase = true)) InputKind.UPI_URI else InputKind.QR_IMAGE
                        onRunAnalysis(payload, kind, allowOnline)
                    }
                )
            }
        } else {
            OutlinedTextField(
                value = textInput,
                onValueChange = { if (it.length <= ShareInputValidator.MAX_TEXT_LENGTH) textInput = it },
                label = {
                    Text(
                        when (selectedTab) {
                            1 -> "Paste suspicious URL"
                            2 -> "Enter UPI ID or upi:// URI"
                            else -> "Paste suspicious message (EN / தமிழ் / Tanglish)"
                        }
                    )
                },
                modifier = Modifier.fillMaxWidth().heightIn(min = 120.dp),
                maxLines = 6
            )
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Allow optional online check", style = MaterialTheme.typography.bodySmall)
            Switch(checked = allowOnline, onCheckedChange = { allowOnline = it })
        }

        statusMessage?.let {
            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }

        if (selectedTab != 3) {
            Button(
                onClick = {
                    val cleaned = textInput.trim()
                    if (cleaned.length < 3) {
                        statusMessage = "Please enter at least 3 characters."
                    } else {
                        val kind = when (selectedTab) {
                            1 -> InputKind.URL
                            2 -> if (cleaned.startsWith("upi://", ignoreCase = true)) InputKind.UPI_URI else InputKind.UPI_VPA
                            else -> InputKind.MESSAGE
                        }
                        onRunAnalysis(cleaned, kind, allowOnline)
                    }
                },
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
            ) {
                Text(if (allowOnline) "Analyse (Local + Online)" else "Analyse Offline")
            }
        }
    }
}

@Composable
@OptIn(ExperimentalGetImage::class)
private fun CameraQrPreview(
    torchOn: Boolean,
    onToggleTorch: () -> Unit,
    onDecoded: (String) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val executor = remember { Executors.newSingleThreadExecutor() }
    val scanner = remember { BarcodeScanning.getClient() }
    var handled by remember { mutableStateOf(false) }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        AndroidView(
            modifier = Modifier.fillMaxWidth().height(260.dp),
            factory = { ctx ->
                val previewView = PreviewView(ctx)
                val future = ProcessCameraProvider.getInstance(ctx)
                future.addListener({
                    val provider = future.get()
                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(previewView.surfaceProvider)
                    }
                    val analysis = ImageAnalysis.Builder()
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .build()
                    analysis.setAnalyzer(executor) { imageProxy ->
                        val mediaImage = imageProxy.image
                        if (mediaImage != null && !handled) {
                            val image = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
                            scanner.process(image)
                                .addOnSuccessListener { barcodes ->
                                    val qr = barcodes.firstOrNull { it.format == Barcode.FORMAT_QR_CODE }?.rawValue
                                    if (!qr.isNullOrBlank() && !handled) {
                                        handled = true
                                        onDecoded(qr)
                                    }
                                }
                                .addOnCompleteListener { imageProxy.close() }
                        } else {
                            imageProxy.close()
                        }
                    }
                    val cam = provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
                    cam.cameraControl.enableTorch(torchOn)
                }, ContextCompat.getMainExecutor(ctx))
                previewView
            }
        )
        OutlinedButton(onClick = onToggleTorch, modifier = Modifier.fillMaxWidth()) {
            Icon(if (torchOn) Icons.Rounded.FlashOff else Icons.Rounded.FlashOn, contentDescription = null)
            Spacer(Modifier.width(6.dp))
            Text(if (torchOn) "Turn Flash Off" else "Turn Flash On")
        }
    }
}
