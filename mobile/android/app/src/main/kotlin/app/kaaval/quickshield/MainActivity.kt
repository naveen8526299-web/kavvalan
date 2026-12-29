package app.kaaval.quickshield

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import androidx.navigation.compose.*
import app.kaaval.core.theme.KaavalTheme
import app.kaaval.core.voice.VoiceGuardian
import app.kaaval.domain.model.AnalysisResult
import app.kaaval.domain.model.InputKind
import app.kaaval.feature.analysis.AnalysisResultScreen
import app.kaaval.feature.family.FamilyGuardianScreen
import app.kaaval.feature.history.HistoryScreen
import app.kaaval.feature.home.HomeScreen
import app.kaaval.feature.home.OnboardingScreen
import app.kaaval.feature.scan.ScanScreen
import app.kaaval.feature.settings.SettingsScreen
import app.kaaval.feature.share.SharePreviewScreen
import app.kaaval.security.ShareInputValidator
import kotlinx.coroutines.launch

/**
 * Single-activity Compose entrypoint handling:
 * - Bottom navigation: Home | Scan | History | Family | Settings
 * - Android Sharesheet (ACTION_SEND & ACTION_SEND_MULTIPLE) via onCreate AND onNewIntent
 * - Deep links (kaaval://check?text=...)
 */
class MainActivity : ComponentActivity() {
    private lateinit var voiceGuardian: VoiceGuardian
    private var incomingShareState = mutableStateOf<Pair<String, String>?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        voiceGuardian = VoiceGuardian(this)
        extractIncomingIntent(intent)

        val app = application as KaavalApp
        setContent {
            val prefs by app.preferences.preferences.collectAsState(initial = app.kaaval.data.prefs.UserPrefs())
            val history by app.repository.observeHistory().collectAsState(initial = emptyList())
            val contacts by app.repository.observeContacts().collectAsState(initial = emptyList())
            val alerts by app.repository.observeAlerts().collectAsState(initial = emptyList())
            var latestResult by remember { mutableStateOf<AnalysisResult?>(null) }
            val navController = rememberNavController()
            val pendingShare by incomingShareState

            LaunchedEffect(pendingShare) {
                if (pendingShare != null) {
                    navController.navigate("share_preview") { launchSingleTop = true }
                }
            }

            KaavalTheme(darkTheme = prefs.darkTheme, largeText = prefs.largeText) {
                val navBackStack by navController.currentBackStackEntryAsState()
                val currentRoute = navBackStack?.destination?.route ?: "home"
                val showBottomBar = currentRoute in setOf("home", "scan", "history", "family", "settings")

                Scaffold(
                    bottomBar = {
                        if (showBottomBar) {
                            NavigationBar {
                                listOf(
                                    Triple("home", "Home", Icons.Rounded.Home),
                                    Triple("scan", "Scan", Icons.Rounded.QrCodeScanner),
                                    Triple("history", "History", Icons.Rounded.History),
                                    Triple("family", "Family", Icons.Rounded.Groups),
                                    Triple("settings", "Settings", Icons.Rounded.Settings)
                                ).forEach { (route, label, icon) ->
                                    NavigationBarItem(
                                        selected = currentRoute == route,
                                        onClick = { navController.navigate(route) { launchSingleTop = true } },
                                        icon = { Icon(icon, contentDescription = label) },
                                        label = { Text(label) }
                                    )
                                }
                            }
                        }
                    }
                ) { padding ->
                    NavHost(
                        navController = navController,
                        startDestination = if (prefs.onboardingDone) "home" else "onboarding",
                        modifier = Modifier.padding(padding)
                    ) {
                        composable("onboarding") {
                            OnboardingScreen(
                                onFinish = {
                                    lifecycleScope.launch { app.preferences.setOnboardingDone(true) }
                                    navController.navigate("home") { popUpTo("onboarding") { inclusive = true } }
                                }
                            )
                        }
                        composable("home") {
                            HomeScreen(
                                language = prefs.language,
                                offlineAvailable = true,
                                guardianCount = contacts.size,
                                onCheckNow = { navController.navigate("scan") },
                                onScanQr = { navController.navigate("scan") },
                                onCheckClipboard = { navController.navigate("scan") },
                                onOpenFamily = { navController.navigate("family") },
                                onOpenSafetyAcademy = { navController.navigate("scan") }
                            )
                        }
                        composable("scan") {
                            ScanScreen(
                                onRunAnalysis = { input, kind, allowOnline ->
                                    lifecycleScope.launch {
                                        latestResult = app.repository.analyze(input, kind, allowOnline || prefs.allowOnlineChecks)
                                        navController.navigate("analysis")
                                    }
                                }
                            )
                        }
                        composable("share_preview") {
                            val pair = pendingShare ?: ("" to "text/plain")
                            SharePreviewScreen(
                                initialContent = pair.first,
                                detectedMime = pair.second,
                                onConfirmAnalyze = { text, kind, allowOnline ->
                                    incomingShareState.value = null
                                    lifecycleScope.launch {
                                        latestResult = app.repository.analyze(text, kind, allowOnline)
                                        navController.navigate("analysis") { popUpTo("home") }
                                    }
                                },
                                onDiscard = {
                                    incomingShareState.value = null
                                    navController.navigate("home") { popUpTo("home") { inclusive = true } }
                                }
                            )
                        }
                        composable("analysis") {
                            val res = latestResult
                            if (res != null) {
                                AnalysisResultScreen(
                                    result = res,
                                    language = prefs.language,
                                    onSpeak = { voiceGuardian.speak(it, prefs.language, prefs.voiceRate) },
                                    onStopVoice = { voiceGuardian.stop() },
                                    onCheckAnother = { navController.navigate("scan") { popUpTo("home") } }
                                )
                            }
                        }
                        composable("history") {
                            HistoryScreen(
                                items = history,
                                onClearAll = { lifecycleScope.launch { app.repository.clearHistory() } }
                            )
                        }
                        composable("family") {
                            FamilyGuardianScreen(
                                contacts = contacts,
                                alerts = alerts,
                                onAddContact = { c -> lifecycleScope.launch { app.repository.addContact(c) } },
                                onRemoveContact = { id -> lifecycleScope.launch { app.repository.removeContact(id) } },
                                onSimulateAlert = { c, type ->
                                    lifecycleScope.launch {
                                        app.repository.sendSimulatedAlert(
                                            contact = c,
                                            scanId = latestResult?.id,
                                            alertType = type,
                                            summary = latestResult?.rawPreviewRedacted ?: "User requested payment verification."
                                        )
                                    }
                                }
                            )
                        }
                        composable("settings") {
                            SettingsScreen(
                                language = prefs.language,
                                darkTheme = prefs.darkTheme,
                                largeText = prefs.largeText,
                                allowOnline = prefs.allowOnlineChecks,
                                voiceRate = prefs.voiceRate,
                                onLanguageChange = { lifecycleScope.launch { app.preferences.setLanguage(it) } },
                                onDarkThemeChange = { lifecycleScope.launch { app.preferences.setDarkTheme(it) } },
                                onLargeTextChange = { lifecycleScope.launch { app.preferences.setLargeText(it) } },
                                onAllowOnlineChange = { lifecycleScope.launch { app.preferences.setAllowOnline(it) } },
                                onVoiceRateChange = { lifecycleScope.launch { app.preferences.setVoiceRate(it) } },
                                onRefreshCache = { lifecycleScope.launch { runCatching { app.repository.refreshFingerprintCache() } } }
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractIncomingIntent(intent)
    }

    override fun onDestroy() {
        voiceGuardian.release()
        super.onDestroy()
    }

    private fun extractIncomingIntent(intent: Intent?) {
        if (intent == null) return
        when (intent.action) {
            Intent.ACTION_SEND -> {
                val mime = intent.type ?: return
                if (!ShareInputValidator.isSupportedMime(mime)) return
                if (ShareInputValidator.isSupportedImageMime(mime)) {
                    val uri: Uri? = intent.getParcelableExtra(Intent.EXTRA_STREAM)
                    if (uri != null) {
                        incomingShareState.value = "Shared QR image received (${uri.lastPathSegment ?: "image"})." to mime
                    }
                } else {
                    val text = ShareInputValidator.sanitizeSharedText(intent.getStringExtra(Intent.EXTRA_TEXT))
                    if (text.isNotBlank()) incomingShareState.value = text to mime
                }
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val mime = intent.type ?: "image/*"
                val count = intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.size ?: 0
                if (count > 0) {
                    incomingShareState.value = "$count shared image(s) queued for local QR review." to mime
                }
            }
            Intent.ACTION_VIEW -> {
                val text = ShareInputValidator.sanitizeSharedText(intent.data?.getQueryParameter("text"))
                if (text.isNotBlank()) incomingShareState.value = text to "text/plain"
            }
        }
    }
}
