package app.kaaval.domain.engine

import app.kaaval.domain.model.*
import kotlin.math.max
import kotlin.math.min

/**
 * KAAVAL Three-Engine Offline Intelligence Pipeline:
 * 1. Action Detection
 * 2. Claim Consistency (English / Tamil / Tanglish)
 * 3. Explainable Risk Engine (LOW / SUSPICIOUS / HIGH + illustrative 0-100 index)
 *
 * Notice: Deterministic rules are primary; scores are NOT calibrated fraud probabilities.
 */
object KaavalIntelligenceEngine {

    private data class Rule(
        val code: String,
        val label: String,
        val severity: String,
        val weight: Int,
        val regex: Regex,
        val en: String,
        val ta: String,
        val tng: String
    )

    private val MESSAGE_RULES = listOf(
        Rule(
            "UPI_PIN_REQUEST", "UPI PIN Request", "critical", 42,
            Regex("(?i)(enter|share|send|type|give|anuppunga|podunga|sollunga).{0,35}(upi\\s*pin|mpin|atm\\s*pin|pin)|(upi\\s*pin|mpin).{0,30}(refund|receive|claim|immediately|anuppunga|podunga|sollunga|கேட்க|அனுப்ப|உள்ளிட|போடுங்க)"),
            "A UPI PIN authorises outgoing payment actions. Receiving money never requires your PIN.",
            "பணத்தைப் பெற UPI PIN தேவையில்லை. PIN உள்ளிட்டால் உங்கள் கணக்கிலிருந்து பணம் செல்லக்கூடும்.",
            "Panam pera UPI PIN thevai illai. PIN pottaa account-la irundhu panam poidum."
        ),
        Rule(
            "OTP_REQUEST", "OTP / Code Request", "critical", 38,
            Regex("(?i)(share|send|tell|read|forward|sollunga|anuppunga).{0,30}(otp|one[\\s-]?time[\\s-]?password|cvv|password|6[\\s-]?digit)|(otp|ஓடிபி).{0,25}(சொல்லுங்க|அனுப்புங்க|பகிர|immediately)"),
            "Never share OTP, CVV, or passwords. Asking for verification codes indicates high account-takeover risk.",
            "OTP, CVV அல்லது கடவுச்சொல்லைக் கேட்பது கணக்கைக் கைப்பற்றும் மோசடியின் அறிகுறி.",
            "OTP / password kekkuradhu scam sign. Yaarkittayum share pannadheenga."
        ),
        Rule(
            "REMOTE_ACCESS_APP", "Remote Access App Instruction", "critical", 40,
            Regex("(?i)\\b(anydesk|teamviewer|quicksupport|rustdesk|screen\\s*share)\\b"),
            "Remote-access apps allow scammers to watch your OTP and control payments.",
            "ரிமோட் செயலிகள் மூலம் மோசடியாளர்கள் உங்கள் திரை மற்றும் OTP ஐப் பார்க்க முடியும்.",
            "Remote access app install panna solraanga — OTP matrum screen paakka vaayppu irukku."
        ),
        Rule(
            "ACCOUNT_BLOCK_THREAT", "Account Block / Disconnection Threat", "high", 22,
            Regex("(?i)(account|bank|upi|sim|electricity|power).{0,35}(blocked|suspended|deactivated|disconnected|block\\s+aagum|cut\\s+aagum)|முடக்கப்படும்|துண்டிக்கப்படும்|digital\\s*arrest|legal\\s*action"),
            "Uses fear of account suspension or power disconnection to rush your decision.",
            "கணக்கு முடக்கப்படும் அல்லது மின்சாரம் துண்டிக்கப்படும் எனப் பயமுறுத்துகிறது.",
            "Account block aagum / power cut aagum endru bayamuruthi avasarappaduthudhu."
        ),
        Rule(
            "URGENCY_PRESSURE", "High Urgency Language", "medium", 14,
            Regex("(?i)\\b(immediately|urgent|urgently|right\\s+now|tonight|today\\s+only|udane|ippo|within\\s+\\d+\\s*(min|hr|hour|hours))\\b|உடனடியாக|உடனே|அவசரம்"),
            "Creates artificial time pressure so you act before verifying with family or your bank.",
            "சரிபார்க்க நேரம் கொடுக்காமல் அவசர அழுத்தத்தை உருவாக்குகிறது.",
            "Check panna time kudukkaama udane action eduka solraanga."
        ),
        Rule(
            "REFUND_CASHBACK_DECEPTION", "Refund / Cashback Payment Trick", "high", 24,
            Regex("(?i)(receive|claim|get|varum|pera).{0,30}(refund|cashback|prize|lottery|reward)|(refund|cashback).{0,25}(varum|pending|claim)|பணம்\\s*பெற|ரீஃபண்ட்|பரிசு|கேஷ்பேக்"),
            "Promises a refund, cashback, or prize alongside suspicious payment instructions.",
            "பணத் திரும்பல் அல்லது பரிசு கிடைக்கும் எனக் கூறி சந்தேகமான செயலைத் தூண்டுகிறது.",
            "Refund / cashback varum endru solli suspicious instruction kudukkaanga."
        ),
        Rule(
            "COLLECT_REQUEST_INSTRUCTION", "Collect Request / Upfront Fee", "high", 24,
            Regex("(?i)(approve|accept)\\s+(the\\s+)?(collect\\s+request|payment\\s+request|mandate|autopay)|(registration|processing)\\s+fee"),
            "Approving a collect request or paying an upfront verification fee deducts your money.",
            "வசூல் கோரிக்கையை ஏற்கவோ முன்பணம் செலுத்தவோ அறிவுறுத்துகிறது.",
            "Collect request approve panna alladhu registration fee katta solraanga."
        )
    )

    private val HIGHLIGHT_RULES = listOf(
        Triple(Regex("(?i)(enter|share|send|type|anuppunga|podunga|sollunga).{0,28}(upi\\s*pin|mpin|pin|otp|cvv|password)"), "critical", "Credential Request"),
        Triple(Regex("(?i)\\b(upi\\s*pin|mpin|otp)\\b"), "critical", "Sensitive Credential"),
        Triple(Regex("(?i)\\b(anydesk|teamviewer|quicksupport)\\b"), "critical", "Remote Access App"),
        Triple(Regex("(?i)(blocked|suspended|disconnected|block\\s+aagum|cut\\s+aagum|முடக்கப்படும்|துண்டிக்கப்படும்)"), "high", "Threat Pressure"),
        Triple(Regex("(?i)(immediately|urgent|urgently|right\\s+now|udane|உடனடியாக|உடனே)"), "medium", "Urgency"),
        Triple(Regex("(?i)(refund|cashback|lottery|prize|refund\\s+varum|பணம்\\s*பெற|ரீஃபண்ட்)"), "high", "Refund / Prize Bait"),
        Triple(Regex("https?://[^\\s<>\"')]+"), "high", "Embedded Link")
    )

    private val CREDENTIAL_SECRET_RE =
        Regex("(?i)\\b(upi\\s*pin|mpin|otp|cvv|password)\\s*(?:is|:|=|-)?\\s*\\d{4,8}\\b")

    fun analyze(
        rawInput: String,
        kind: InputKind,
        cachedFingerprintHit: String? = null
    ): AnalysisResult {
        val startNs = System.nanoTime()
        val text = rawInput.trim()
        val lower = text.lowercase()
        val indicators = mutableListOf<WarningIndicator>()
        var parsedUpi: ParsedUpiPayload? = null

        when (kind) {
            InputKind.URL -> indicators.addAll(UrlStaticAnalyzer.analyze(text))
            InputKind.UPI_URI, InputKind.QR_IMAGE -> {
                parsedUpi = UpiUriParser.parse(text)
                if (parsedUpi != null) {
                    if (parsedUpi.action == "collect") {
                        indicators.add(
                            WarningIndicator(
                                "QR_COLLECT_ACTION", "UPI Collect Request URI", "high", 32, "upi://collect",
                                "Approving a collect request deducts money from your account.",
                                "வசூல் கோரிக்கையை ஏற்றால் பணம் கழிக்கப்படும்.",
                                "Collect request approve panna panam pogum."
                            )
                        )
                    }
                    if (!parsedUpi.note.isNullOrBlank()) {
                        indicators.addAll(runMessageRules(parsedUpi.note))
                    }
                    val amountNum = parsedUpi.amount?.toDoubleOrNull()
                    if (amountNum != null && amountNum >= 10000.0) {
                        indicators.add(
                            WarningIndicator(
                                "QR_HIGH_AMOUNT", "High Pre-filled Amount (${parsedUpi.currency} ${parsedUpi.amount})",
                                "medium", 16, "${parsedUpi.currency} ${parsedUpi.amount}",
                                "Verify this pre-filled amount carefully before approving.",
                                "முன்கூட்டியே நிரப்பப்பட்ட அதிகத் தொகையைச் சரிபார்க்கவும்.",
                                "High pre-filled amount check pannunga."
                            )
                        )
                    }
                } else {
                    indicators.addAll(runMessageRules(text))
                }
            }
            InputKind.UPI_VPA -> {
                val ok = UpiUriParser.isValidVpaFormat(text)
                if (!ok) {
                    indicators.add(
                        WarningIndicator(
                            "MALFORMED_VPA", "Malformed UPI ID Format", "low", 12, text.take(50),
                            "Does not match the standard name@handle UPI ID format.",
                            "இது சாதாரண name@handle UPI ID வடிவத்தில் இல்லை.",
                            "Standard name@handle format illai."
                        )
                    )
                }
            }
            InputKind.MESSAGE -> {
                indicators.addAll(runMessageRules(text))
                // Inspect any embedded URL statically
                Regex("https?://[^\\s<>\"')]+").find(text)?.value?.let { embedded ->
                    val urlInds = UrlStaticAnalyzer.analyze(embedded)
                    if (urlInds.isNotEmpty()) {
                        val w = min(30, urlInds.sumOf { it.weight })
                        indicators.add(
                            WarningIndicator(
                                "EMBEDDED_URL", "Suspicious Embedded Link",
                                if (w >= 20) "high" else "medium", w, embedded.take(80),
                                "Message includes a link showing warning signs. Do not open directly.",
                                "செய்தியில் எச்சரிக்கை அறிகுறிகள் உள்ள இணைப்பு உள்ளது.",
                                "Message-la suspicious link irukku."
                            )
                        )
                    }
                }
            }
        }

        if (cachedFingerprintHit != null) {
            indicators.add(
                WarningIndicator(
                    "CACHED_FINGERPRINT_MATCH", "Matched Cached Reference Hash ($cachedFingerprintHit)",
                    "high", 28, "SHA-256 local cache match",
                    "Matches a locally cached scam pattern hash.",
                    "சேமிக்கப்பட்ட மோசடிப் பதிவோடு பொருந்துகிறது.",
                    "Cached reference hash-udan match aagudhu."
                )
            )
        }

        val codes = indicators.map { it.code }.toSet()
        var score = indicators.sumOf { max(0, it.weight) }
        val hasCred = codes.any { it in setOf("UPI_PIN_REQUEST", "OTP_REQUEST", "REMOTE_ACCESS_APP") }
        val hasPressure = codes.any { it in setOf("ACCOUNT_BLOCK_THREAT", "URGENCY_PRESSURE", "REFUND_CASHBACK_DECEPTION") }
        if (hasCred && hasPressure && score < 76) score = 76
        else if (hasCred && score < 55) score = 55
        score = min(100, max(0, score))

        val tier = when {
            score >= 50 -> RiskTier.HIGH
            score >= 25 -> RiskTier.SUSPICIOUS
            else -> RiskTier.LOW
        }

        // Engine 1: Action Detection
        val claimsReceive = Regex("(?i)(refund|cashback|prize|lottery|receive|claim|panam\\s+varum|refund\\s+varum|பணம்\\s*பெற|ரீஃபண்ட்)").containsMatchIn(lower)
        val claimsPurchase = Regex("(?i)(shop|mart|grocery|bill|cafe|tea|order|purchase|buy|fees?)").containsMatchIn(lower)
        val action = when {
            codes.contains("QR_COLLECT_ACTION") || codes.contains("COLLECT_REQUEST_INSTRUCTION") || Regex("(?i)collect\\s+request").containsMatchIn(lower) -> PaymentAction.COLLECT_REQUEST
            hasCred -> PaymentAction.PAYMENT_AUTHORISATION
            parsedUpi?.action == "pay" -> PaymentAction.OUTGOING_PAYMENT
            claimsReceive -> PaymentAction.REFUND_CLAIM
            Regex("(?i)(pay\\s*(rs|inr|₹)?\\s*\\d+|send\\s+money|anuppunga)").containsMatchIn(lower) -> PaymentAction.OUTGOING_PAYMENT
            else -> PaymentAction.UNKNOWN
        }

        // Engine 2: Claim Consistency
        val (consistency, cEn, cTa, cTng) = when {
            claimsReceive && (action == PaymentAction.PAYMENT_AUTHORISATION || action == PaymentAction.COLLECT_REQUEST || action == PaymentAction.OUTGOING_PAYMENT) ->
                Quad(
                    ClaimConsistency.MISMATCH,
                    "Mismatch: Claims you will receive money, yet asks for an action that can authorise outgoing payment.",
                    "முரண்பாடு: பணம் கிடைக்கும் என்கிறது, ஆனால் பணம் செல்லக்கூடிய செயலைக் கேட்கிறது.",
                    "Mismatch: Panam varum endru solli, panam pogura action kekkudhu."
                )
            claimsPurchase && action == PaymentAction.OUTGOING_PAYMENT && !hasCred ->
                Quad(
                    ClaimConsistency.CONSISTENT,
                    "Consistent with a purchase payment, subject to verifying the registered payee name.",
                    "பொருள் வாங்கும் கட்டணத்திற்குப் பொருந்துகிறது. பெறுநர் பெயரைச் சரிபார்க்கவும்.",
                    "Purchase payment maadhiri irukku. Payee peyar verify pannunga."
                )
            action == PaymentAction.PAYMENT_AUTHORISATION || action == PaymentAction.COLLECT_REQUEST ->
                Quad(
                    ClaimConsistency.MISMATCH,
                    "Mismatch / High Caution: Sharing PIN/OTP or approving unexpected collect requests is unsafe.",
                    "முரண்பாடு / அதிக கவனம்: PIN/OTP பகிர்வதோ எதிர்பாராத வசூல் கோரிக்கையை ஏற்பதோ ஆபத்தானது.",
                    "Mismatch / Caution: PIN/OTP share panradho unexpected collect approve panradho safe illai."
                )
            else ->
                Quad(
                    ClaimConsistency.UNCLEAR,
                    "Insufficient evidence to confirm claim consistency independently.",
                    "கூற்றின் பொருத்தத்தை உறுதிப்படுத்தப் போதுமான விவரங்கள் இல்லை.",
                    "Claim consistency verify panna podhumana vivaram illai."
                )
        }

        val phrases = extractHighlights(text)
        val credWarning = CREDENTIAL_SECRET_RE.containsMatchIn(text)
        val redacted = redactSecrets(text).take(260)

        val facts = mutableListOf("Analysed offline on device using KAAVAL deterministic rules.")
        if (parsedUpi != null) {
            parsedUpi.payeeVpa?.let { facts.add("Encoded payee VPA (pa): $it") }
            parsedUpi.amount?.let { facts.add("Encoded amount: ${parsedUpi.currency} $it") }
        }
        facts.add("${indicators.count { it.weight > 0 }} rule-based warning signal(s) matched.")

        val inferred = indicators.filter { it.weight > 0 }.map { "${it.label}: ${it.explanationEn}" }
            .ifEmpty { listOf("No built-in scam phrasing matched — still verify payee independently.") }

        val unknowns = listOf(
            "Offline analysis cannot verify current live domain reputation.",
            "Real-world merchant identity and bank account status are unavailable without official NPCI/bank integration."
        )

        val (sEn, sTa, sTng) = when (tier) {
            RiskTier.HIGH -> Triple(
                "High risk ($score/100): Strong warning indicators detected. Do not enter your UPI PIN or share OTP.",
                "அதிக ஆபத்து ($score/100): வலுவான மோசடி அறிகுறிகள் உள்ளன. UPI PIN/OTP பகிர வேண்டாம்.",
                "High risk ($score/100): Strong scam signs irukku. UPI PIN/OTP share pannadheenga."
            )
            RiskTier.SUSPICIOUS -> Triple(
                "Suspicious ($score/100): Caution signs detected. Pause and verify through an official app.",
                "சந்தேகம் ($score/100): எச்சரிக்கை அறிகுறிகள் உள்ளன. அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும்.",
                "Suspicious ($score/100): Warning signs irukku. Official app-la verify pannunga."
            )
            RiskTier.LOW -> Triple(
                "Low observable risk ($score/100): No known scam rule triggered. This does NOT guarantee safety.",
                "குறைந்த ஆபத்து ($score/100): அறியப்பட்ட மோசடி அறிகுறி இல்லை. ஆனாலும் 100% பாதுகாப்பானது என்று அர்த்தமல்ல.",
                "Low observable risk ($score/100): Known scam sign illai, aana 100% safe endru artham illai."
            )
        }

        val (rEn, rTa, rTng) = if (tier == RiskTier.HIGH) {
            Triple(
                "Stop and do not enter your PIN. Verify via official bank app or dial 1930 if money was already sent.",
                "நிறுத்தி, PIN உள்ளிடாதீர்கள். அதிகாரப்பூர்வ வங்கிச் செயலியில் சரிபார்க்கவும். பணம் இழந்தால் 1930 அழைக்கவும்.",
                "Stop pannunga, PIN podadheenga. Official bank app-la verify pannunga. Panam poirundha 1930 call pannunga."
            )
        } else {
            Triple(
                "Always confirm the registered payee name and exact amount inside your UPI app before approving.",
                "பணம் செலுத்தும் முன் UPI செயலியில் பதிவுசெய்யப்பட்ட பெயரையும் தொகையையும் சரிபார்க்கவும்.",
                "Payment approve panradhukku munnaadi payee peyar matrum amount check pannunga."
            )
        }

        val elapsedMs = (System.nanoTime() - startNs) / 1_000_000L

        return AnalysisResult(
            inputKind = kind,
            rawPreviewRedacted = redacted,
            riskScore = score,
            riskTier = tier,
            paymentAction = action,
            claimConsistency = consistency,
            consistencyEn = cEn,
            consistencyTa = cTa,
            consistencyTanglish = cTng,
            summaryEn = sEn,
            summaryTa = sTa,
            summaryTanglish = sTng,
            recommendationEn = rEn,
            recommendationTa = rTa,
            recommendationTanglish = rTng,
            indicators = indicators,
            matchedPhrases = phrases,
            detectedFacts = facts,
            inferredPossibilities = inferred,
            unknownInformation = unknowns,
            parsedUpi = parsedUpi,
            processingMode = ProcessingMode.OFFLINE_LOCAL,
            onlineChecksAvailable = false,
            credentialWarning = credWarning,
            measuredLatencyMs = elapsedMs
        )
    }

    private fun runMessageRules(text: String): List<WarningIndicator> =
        MESSAGE_RULES.mapNotNull { rule ->
            rule.regex.find(text)?.let { match ->
                WarningIndicator(
                    code = rule.code,
                    label = rule.label,
                    severity = rule.severity,
                    weight = rule.weight,
                    evidenceSnippet = redactSecrets(match.value).take(90),
                    explanationEn = rule.en,
                    explanationTa = rule.ta,
                    explanationTanglish = rule.tng
                )
            }
        }

    private fun extractHighlights(text: String): List<MatchedPhrase> {
        val result = mutableListOf<MatchedPhrase>()
        val seen = mutableSetOf<String>()
        for ((regex, severity, label) in HIGHLIGHT_RULES) {
            regex.findAll(text).forEach { m ->
                val p = m.value.trim()
                val key = p.lowercase()
                if (p.length >= 3 && key !in seen) {
                    seen.add(key)
                    result.add(MatchedPhrase(p, m.range.first, m.range.last + 1, severity, label))
                }
            }
        }
        return result.sortedBy { it.start }.take(12)
    }

    fun redactSecrets(text: String): String = text
        .replace(Regex("(?i)(upi\\s*pin|mpin|pin)\\s*(?:is|:|=|-)?\\s*\\d{4,6}"), "$1 [REDACTED]")
        .replace(Regex("(?i)(otp|cvv)\\s*(?:is|:|=|-)?\\s*\\d{3,8}"), "$1 [REDACTED]")
        .replace(Regex("\\b(?:\\d[ -]?){13,19}\\b"), "[CARD-REDACTED]")

    private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
}
