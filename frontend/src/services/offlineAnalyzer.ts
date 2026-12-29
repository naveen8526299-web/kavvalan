import { ActionDetection, AnalysisResult, Indicator, MatchedPhrase, RiskLevel, RiskTier } from '../types';

/**
 * Offline Guardian — Pure browser-side deterministic analyzer.
 * Never transmits message text, URLs, or UPI strings over the network.
 */

interface RuleDef {
  code: string;
  label: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  weight: number;
  regex: RegExp;
  explanation_en: string;
  explanation_ta: string;
  explanation_tanglish: string;
}

const OFFLINE_RULES: RuleDef[] = [
  {
    code: 'UPI_PIN_REQUEST',
    label: 'UPI PIN Request',
    category: 'credential_theft',
    severity: 'critical',
    weight: 42,
    regex: /(?:enter|share|send|type|give|provide|confirm|verify|anuppunga|podunga|sollunga|kudunga).{0,35}(?:upi\s*pin|mpin|atm\s*pin|pin)|(?:upi\s*pin|mpin).{0,30}(?:receive|refund|claim|immediately|anuppunga|podunga|sollunga|கேட்க|அனுப்ப|உள்ளிட|போடுங்க)/i,
    explanation_en: 'A UPI PIN authorises outgoing payment actions. Receiving money or a refund never requires entering your PIN.',
    explanation_ta: 'பணத்தைப் பெற UPI PIN தேவையில்லை. PIN உள்ளிட்டால் உங்கள் கணக்கிலிருந்து பணம் செல்லக்கூடும்.',
    explanation_tanglish: 'Panam pera UPI PIN thevai illai. PIN pottaa unga account-la irundhu panam poidum.',
  },
  {
    code: 'OTP_REQUEST',
    label: 'OTP / Verification Code Request',
    category: 'credential_theft',
    severity: 'critical',
    weight: 38,
    regex: /(?:share|send|tell|read|forward|enter|sollunga|anuppunga).{0,30}(?:otp|one[\s-]?time[\s-]?password|cvv|password|6[\s-]?digit\s*code)|(?:otp|ஓடிபி).{0,25}(?:சொல்லுங்க|அனுப்புங்க|பகிர|immediately)/i,
    explanation_en: 'Asking for an OTP or password is a strong account-takeover indicator. Never share verification codes.',
    explanation_ta: 'OTP அல்லது கடவுச்சொல்லைக் கேட்பது கணக்கைத் திருடும் அறிகுறி. அதை யாருடனும் பகிராதீர்கள்.',
    explanation_tanglish: 'OTP alladhu password kekkuradhu scam sign. Yaarkittayum share pannadheenga.',
  },
  {
    code: 'REMOTE_ACCESS_APP',
    label: 'Remote Access App Instruction',
    category: 'device_takeover',
    severity: 'critical',
    weight: 40,
    regex: /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share)\b/i,
    explanation_en: 'Remote-access apps let scammers view your screen and capture OTPs live.',
    explanation_ta: 'ரிமோட் செயலிகள் மூலம் மோசடியாளர்கள் உங்கள் திரை மற்றும் OTP ஐப் பார்க்க முடியும்.',
    explanation_tanglish: 'Remote access app install panna solraanga — screen matrum OTP paakka vaayppu irukku.',
  },
  {
    code: 'ACCOUNT_BLOCK_THREAT',
    label: 'Account Block / Disconnection Threat',
    category: 'threat_coercion',
    severity: 'high',
    weight: 22,
    regex: /(?:account|bank|upi|sim|electricity|power).{0,35}(?:blocked|suspended|deactivated|disconnected|block\s+aagum|cut\s+aagum)|முடக்கப்படும்|துண்டிக்கப்படும்|digital\s*arrest|legal\s*action/i,
    explanation_en: 'Uses fear of suspension or disconnection to pressure you into acting quickly without verifying.',
    explanation_ta: 'கணக்கு முடக்கப்படும் அல்லது மின்சாரம் துண்டிக்கப்படும் என்ற பயத்தைக் காட்டி அவசரப்படுத்துகிறது.',
    explanation_tanglish: 'Account block aagum / power cut aagum endru bayamuruthi avasarappaduthudhu.',
  },
  {
    code: 'URGENCY_PRESSURE',
    label: 'High Urgency Language',
    category: 'social_engineering',
    severity: 'medium',
    weight: 14,
    regex: /\b(?:immediately|urgent|urgently|right\s+now|within\s+\d+\s*(?:min|minute|minutes|hr|hour|hours)|tonight|today\s+only|udane|ippo(?:dhe)?)\b|உடனடியாக|உடனே|அவசரம்/i,
    explanation_en: 'Creates artificial time pressure to prevent you from checking with your bank or family.',
    explanation_ta: 'சரிபார்க்க நேரம் கொடுக்காமல் அவசர அழுத்தத்தை உருவாக்குகிறது.',
    explanation_tanglish: 'Check panna time kudukkaama udane action eduka solraanga.',
  },
  {
    code: 'REFUND_CASHBACK_DECEPTION',
    label: 'Refund / Cashback Payment Trick',
    category: 'payment_deception',
    severity: 'high',
    weight: 24,
    regex: /(?:receive|claim|get|varum|pera).{0,30}(?:refund|cashback|prize|lottery|reward)|(?:refund|cashback).{0,25}(?:varum|pending|kidaikkum|claim)|பணம்\s*பெற|ரீஃபண்ட்|பரிசு|கேஷ்பேக்/i,
    explanation_en: 'Claims you will receive a refund, cashback, or prize alongside suspicious payment instructions.',
    explanation_ta: 'பணத் திரும்பல் அல்லது பரிசு கிடைக்கும் எனக் கூறி சந்தேகமான செயலைச் செய்யத் தூண்டுகிறது.',
    explanation_tanglish: 'Refund / cashback varum endru solli suspicious instruction kudukkaanga.',
  },
  {
    code: 'SUSPICIOUS_PAYMENT_INSTRUCTION',
    label: 'Suspicious Collect / Fee Instruction',
    category: 'payment_deception',
    severity: 'high',
    weight: 22,
    regex: /\b(?:approve|accept)\s+(?:the\s+)?(?:collect\s+request|payment\s+request|mandate|autopay)|(?:registration|processing)\s+fee\b/i,
    explanation_en: 'Asks you to approve a collect request or pay an upfront fee.',
    explanation_ta: 'வசூல் கோரிக்கையை ஏற்கவோ முன்பணம் செலுத்தவோ அறிவுறுத்துகிறது.',
    explanation_tanglish: 'Collect request approve panna alladhu registration fee katta solraanga.',
  },
  {
    code: 'FAKE_BANK_IMPERSONATION',
    label: 'KYC / Official Impersonation Signal',
    category: 'impersonation',
    severity: 'medium',
    weight: 15,
    regex: /\b(?:kyc\s+(?:expired|update|pending|suspended)|sbi|hdfc|icici|rbi|npci|tangedco|eb\s+officer)\b.{0,40}\b(?:update|verify|blocked|suspended|officer|alert|link)\b/i,
    explanation_en: 'Appears to imitate a bank, utility board, or government notice.',
    explanation_ta: 'வங்கி அல்லது அரசு அதிகாரி போலத் தோற்றமளிக்கும் அறிகுறி உள்ளது.',
    explanation_tanglish: 'Bank alladhu official notice maadhiri act panra sign irukku.',
  },
];

const PHRASE_RULES: Array<[RegExp, string, string]> = [
  [/(?:enter|share|send|type|give|anuppunga|podunga|sollunga).{0,28}(?:upi\s*pin|mpin|pin|otp|cvv|password)/gi, 'critical', 'Credential Request'],
  [/\b(?:upi\s*pin|mpin|otp)\b/gi, 'critical', 'Sensitive Credential'],
  [/\b(?:anydesk|teamviewer|quicksupport)\b/gi, 'critical', 'Remote Access App'],
  [/(?:blocked|suspended|disconnected|block\s+aagum|cut\s+aagum|முடக்கப்படும்|துண்டிக்கப்படும்)/gi, 'high', 'Threat Pressure'],
  [/(?:immediately|urgent|urgently|right\s+now|udane|உடனடியாக|உடனே|within\s+\d+\s*(?:min|hr|hour|hours))/gi, 'medium', 'Urgency'],
  [/(?:refund|cashback|lottery|prize|refund\s+varum|பணம்\s*பெற|ரீஃபண்ட்)/gi, 'high', 'Refund / Prize Bait'],
  [/https?:\/\/[^\s<>"')]+/gi, 'high', 'Embedded Link'],
];

export function analyzeOffline(
  mode: 'message' | 'url' | 'vpa' | 'qr',
  rawInput: string,
): AnalysisResult {
  const text = rawInput.trim();
  const indicators: Indicator[] = [];
  const metadata: Record<string, any> = { processed_locally: true };

  if (mode === 'url') {
    const normalized = text.includes('://') ? text : `http://${text}`;
    let hostname = '';
    let scheme = 'http';
    try {
      const u = new URL(normalized);
      hostname = u.hostname.toLowerCase();
      scheme = u.protocol.replace(':', '').toLowerCase();
      metadata.hostname = hostname;
      metadata.scheme = scheme;
      metadata.is_https = scheme === 'https';
      metadata.is_ip_address = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
      metadata.ssrf_safe_mode = true;
      metadata.fetched_externally = false;
      if (scheme === 'http') {
        indicators.push({
          code: 'NO_HTTPS',
          label: 'Unencrypted HTTP Connection',
          category: 'transport_security',
          severity: 'medium',
          weight: 16,
          evidence_snippet: 'http://',
          explanation_en: 'This link does not use HTTPS encryption.',
          explanation_ta: 'இந்த இணைப்பு HTTPS பாதுகாப்பைப் பயன்படுத்தவில்லை.',
          explanation_tanglish: 'Indha link-la HTTPS security illai.',
        });
      }
      if (metadata.is_ip_address) {
        indicators.push({
          code: 'IP_ADDRESS_URL',
          label: 'Raw IP Address URL',
          category: 'url_structure',
          severity: 'high',
          weight: 30,
          evidence_snippet: hostname,
          explanation_en: 'Uses a raw IP address instead of a verified company domain.',
          explanation_ta: 'அதிகாரப்பூர்வ டொமைனுக்கு பதிலாக நேரடி IP முகவரியைப் பயன்படுத்துகிறது.',
          explanation_tanglish: 'Official domain illaama raw IP address use pannudhu.',
        });
      }
      if (/\.(xyz|top|click|zip|gq|tk|ml|ga|cf|live|icu)$/i.test(hostname)) {
        indicators.push({
          code: 'SUSPICIOUS_TLD',
          label: 'High-Abuse Domain Ending',
          category: 'domain_reputation',
          severity: 'medium',
          weight: 18,
          evidence_snippet: hostname,
          explanation_en: 'This domain ending is frequently used in disposable phishing sites.',
          explanation_ta: 'இந்த டொமைன் முடிவு போலித் தளங்களில் அடிக்கடி பயன்படுத்தப்படுகிறது.',
          explanation_tanglish: 'Indha domain ending phishing sites-la adhigama irukkum.',
        });
      }
      if (/(sbi|hdfc|icici|axis|paytm|phonepe|npci|uidai)/i.test(hostname) && !/(onlinesbi\.sbi|sbi\.co\.in|hdfcbank\.com|icicibank\.com|axisbank\.com|paytm\.com|phonepe\.com|npci\.org\.in|uidai\.gov\.in)$/i.test(hostname)) {
        indicators.push({
          code: 'BRAND_LOOKALIKE_DOMAIN',
          label: 'Possible Bank / Brand Lookalike Domain',
          category: 'lookalike_domain',
          severity: 'high',
          weight: 32,
          evidence_snippet: hostname,
          explanation_en: 'Mentions a trusted brand name but does not match its official domain.',
          explanation_ta: 'நம்பகமான வங்கியின் பெயரைக் கொண்டிருந்தாலும் அதிகாரப்பூர்வ டொமைனுடன் பொருந்தவில்லை.',
          explanation_tanglish: 'Trusted bank peyar irundhaalum official domain illai.',
        });
      }
      if (/(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|shorturl\.at)/i.test(hostname)) {
        indicators.push({
          code: 'URL_SHORTENER',
          label: 'Shortened / Masked Link',
          category: 'obfuscation',
          severity: 'medium',
          weight: 18,
          explanation_en: 'Shortened links hide the real destination website.',
          explanation_ta: 'சுருக்கப்பட்ட இணைப்பு உண்மையான இணையதளத்தை மறைக்கிறது.',
          explanation_tanglish: 'Shortened link real website-ai maraikkudhu.',
          evidence_snippet: hostname,
        });
      }
      if (/(kyc|verify|update|refund|login|upi|pin|otp)/i.test(normalized)) {
        indicators.push({
          code: 'SUSPICIOUS_URL_KEYWORDS',
          label: 'Payment / Verification Keywords in Link',
          category: 'phishing_structure',
          severity: 'medium',
          weight: 14,
          evidence_snippet: normalized.slice(0, 60),
          explanation_en: 'Contains sensitive words commonly used in phishing URLs.',
          explanation_ta: 'போலித் தளங்களில் காணப்படும் முக்கியச் சொற்கள் இணைப்பில் உள்ளன.',
          explanation_tanglish: 'Phishing links-la varum words indha URL-la irukku.',
        });
      }
    } catch {
      indicators.push({
        code: 'INVALID_URL_FORMAT',
        label: 'Malformed URL',
        category: 'url_structure',
        severity: 'medium',
        weight: 20,
        evidence_snippet: text.slice(0, 60),
        explanation_en: 'Could not parse this as a valid web address.',
        explanation_ta: 'இதைச் சரியான இணைய முகவரியாகப் படிக்க முடியவில்லை.',
        explanation_tanglish: 'Idhai valid URL-a read panna mudiyala.',
      });
    }
  } else if ((mode === 'qr' || mode === 'vpa') && text.toLowerCase().startsWith('upi://')) {
    try {
      const u = new URL(text);
      const params = u.searchParams;
      const upiAction = u.hostname.toLowerCase() || u.pathname.replace(/^\/+/, '').toLowerCase();
      const pa = params.get('pa') || '';
      const pn = params.get('pn') || '';
      const am = params.get('am') || '';
      const cu = params.get('cu') || 'INR';
      const tn = params.get('tn') || '';
      metadata.payload_type = 'upi_uri';
      metadata.upi_action = upiAction;
      metadata.upi_params = { pa, pn, am, cu, tn, tr: params.get('tr') || '' };
      metadata.payment_initiated = false;

      if (upiAction === 'collect') {
        indicators.push({
          code: 'QR_COLLECT_ACTION',
          label: 'UPI Collect Request URI',
          category: 'payment_deception',
          severity: 'high',
          weight: 32,
          evidence_snippet: 'upi://collect',
          explanation_en: 'Approving a collect request deducts money from your account.',
          explanation_ta: 'வசூல் கோரிக்கையை ஏற்றால் உங்கள் கணக்கிலிருந்து பணம் கழிக்கப்படும்.',
          explanation_tanglish: 'Collect request approve panna unga account-la irundhu panam pogum.',
        });
      }
      if (am && parseFloat(am) >= 10000) {
        indicators.push({
          code: 'QR_HIGH_AMOUNT',
          label: `High Pre-filled Amount (${cu} ${am})`,
          category: 'payment_amount',
          severity: 'medium',
          weight: 16,
          evidence_snippet: `${cu} ${am}`,
          explanation_en: 'Verify this pre-filled amount carefully before approving.',
          explanation_ta: 'முன்கூட்டியே நிரப்பப்பட்ட அதிகத் தொகையைச் சரிபார்க்கவும்.',
          explanation_tanglish: 'Pre-filled high amount-ai payment munnaadi nalla check pannunga.',
        });
      }
      if (tn) {
        for (const r of OFFLINE_RULES) {
          if (r.regex.test(tn)) {
            indicators.push({
              code: r.code,
              label: r.label,
              category: r.category,
              severity: r.severity,
              weight: r.weight,
              evidence_snippet: tn.slice(0, 80),
              explanation_en: r.explanation_en,
              explanation_ta: r.explanation_ta,
              explanation_tanglish: r.explanation_tanglish,
            });
          }
        }
      }
    } catch {
      indicators.push({
        code: 'MALFORMED_UPI',
        label: 'Malformed UPI URI',
        category: 'qr_integrity',
        severity: 'medium',
        weight: 20,
        evidence_snippet: text.slice(0, 60),
        explanation_en: 'The UPI payload could not be parsed cleanly.',
        explanation_ta: 'UPI இணைப்பைச் சரியாகப் படிக்க முடியவில்லை.',
        explanation_tanglish: 'Indha UPI URI-ai properly read panna mudiyala.',
      });
    }
  } else if (mode === 'vpa') {
    const ok = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,30}$/.test(text);
    metadata.payload_type = 'vpa';
    metadata.vpa_format_valid = ok;
    indicators.push({
      code: ok ? 'VPA_FORMAT_INFO' : 'MALFORMED_VPA',
      label: ok ? 'Format Valid Only — Identity Unverified' : 'Malformed UPI ID Format',
      category: 'vpa_format',
      severity: ok ? 'info' : 'low',
      weight: ok ? 0 : 12,
      evidence_snippet: ok ? 'Standard name@handle format' : text.slice(0, 50),
      explanation_en: ok
        ? 'An unfamiliar UPI ID format alone does not indicate fraud, and format validity does not verify who owns it.'
        : 'Does not match standard name@handle UPI ID format.',
      explanation_ta: ok
        ? 'அறிமுகமில்லாத UPI ID வடிவம் மட்டுமே மோசடி அல்ல; பெயரை உங்கள் UPI செயலியில் சரிபார்க்கவும்.'
        : 'இது சாதாரண name@handle என்ற UPI ID வடிவத்தில் இல்லை.',
      explanation_tanglish: ok
        ? 'Format valid dhaan, aana owner yaar endru UPI app-la verify pannunga.'
        : 'Idhu standard name@handle UPI ID format illai.',
    });
  } else {
    for (const r of OFFLINE_RULES) {
      const m = text.match(r.regex);
      if (m) {
        indicators.push({
          code: r.code,
          label: r.label,
          category: r.category,
          severity: r.severity,
          weight: r.weight,
          evidence_snippet: m[0].slice(0, 100),
          explanation_en: r.explanation_en,
          explanation_ta: r.explanation_ta,
          explanation_tanglish: r.explanation_tanglish,
        });
      }
    }
  }

  // Score calculation
  let raw = indicators.reduce((sum, i) => sum + i.weight, 0);
  const codes = new Set(indicators.map((i) => i.code));
  const hasCred = codes.has('UPI_PIN_REQUEST') || codes.has('OTP_REQUEST') || codes.has('REMOTE_ACCESS_APP');
  const hasPressure = codes.has('ACCOUNT_BLOCK_THREAT') || codes.has('URGENCY_PRESSURE') || codes.has('REFUND_CASHBACK_DECEPTION');
  if (hasCred && hasPressure && raw < 75) raw = 76;
  else if (hasCred && raw < 55) raw = 55;
  const riskScore = Math.max(0, Math.min(100, raw));
  const riskLevel: RiskLevel =
    riskScore >= 75 ? 'CRITICAL' : riskScore >= 50 ? 'HIGH' : riskScore >= 25 ? 'MEDIUM' : 'LOW';
  const riskTier: RiskTier =
    riskScore >= 50 ? 'HIGH' : riskScore >= 25 ? 'SUSPICIOUS' : 'LOW';

  // Engine 1 & 2
  const lower = text.toLowerCase();
  const claimsReceive = /refund|cashback|prize|lottery|receive|claim|panam\s+varum|refund\s+varum|பணம்\s*பெற|ரீஃபண்ட்/i.test(lower);
  const claimsPurchase = /shop|mart|grocery|bill|cafe|tea|order|purchase|buy|fees?/i.test(lower);
  let actionCode = 'unknown_action';
  if (codes.has('QR_COLLECT_ACTION') || /collect\s+request|approve\s+(?:the\s+)?request/i.test(lower)) {
    actionCode = 'upi_collect_request';
  } else if (hasCred) {
    actionCode = 'payment_authorisation';
  } else if (metadata.upi_action === 'pay') {
    actionCode = 'sending_money';
  } else if (claimsReceive) {
    actionCode = 'refund_claim';
  } else if (/pay\s*(?:rs|inr|₹)?\s*\d+|send\s+money|anuppunga/i.test(lower)) {
    actionCode = 'sending_money';
  }

  const actionLabels: Record<string, [string, string, string]> = {
    sending_money: ['Outgoing payment (sending money)', 'பணம் அனுப்புதல்', 'Panam anuppudhal (outgoing payment)'],
    upi_collect_request: ['UPI collect request (pulls money on approval)', 'UPI வசூல் கோரிக்கை', 'UPI collect request'],
    payment_authorisation: ['Potential payment authorisation (PIN/OTP/mandate)', 'சாத்தியமான கட்டண அங்கீகாரம் (PIN/OTP)', 'Payment authorisation vaayppu (PIN/OTP)'],
    refund_claim: ['Refund / cashback claim', 'பணத் திரும்பல் கோரிக்கை', 'Refund / cashback claim'],
    unknown_action: ['Unable to determine the actual payment action.', 'உண்மையான கட்டணச் செயலைத் தீர்மானிக்க முடியவில்லை.', 'Unmaiyana payment action enna endru solla mudiyavillai.'],
  };

  let consistency: 'consistent' | 'mismatch' | 'unclear' = 'unclear';
  let cEn = 'Insufficient context to verify claim consistency.';
  let cTa = 'கூற்றின் பொருத்தத்தை உறுதிப்படுத்தப் போதுமான விவரங்கள் இல்லை.';
  let cTng = 'Claim consistency verify panna podhumana vivaram illai.';

  if (claimsReceive && (actionCode === 'payment_authorisation' || actionCode === 'upi_collect_request' || actionCode === 'sending_money')) {
    consistency = 'mismatch';
    cEn = 'Mismatch: Claims you will receive money, yet asks for an action that can authorise outgoing payment.';
    cTa = 'முரண்பாடு: பணம் கிடைக்கும் என்கிறது, ஆனால் பணம் செல்லக்கூடிய செயலைக் கேட்கிறது.';
    cTng = 'Mismatch: Panam varum endru solli, panam pogura action kekkudhu.';
  } else if (claimsPurchase && actionCode === 'sending_money' && !hasCred) {
    consistency = 'consistent';
    cEn = 'Consistent with a regular purchase payment, subject to verifying the payee name.';
    cTa = 'பொருள் வாங்கும் கட்டணத்திற்குப் பொருந்துகிறது. பெறுநர் பெயரைச் சரிபார்க்கவும்.';
    cTng = 'Normal purchase payment maadhiri irukku. Payee peyar verify pannunga.';
  } else if (actionCode === 'payment_authorisation' || actionCode === 'upi_collect_request') {
    consistency = 'mismatch';
    cEn = 'Mismatch / High Caution: Sharing PIN/OTP or approving unexpected collect requests is unsafe.';
    cTa = 'முரண்பாடு / அதிக கவனம்: PIN/OTP பகிர்வது அல்லது எதிர்பாராத கோரிக்கையை ஏற்பது ஆபத்தானது.';
    cTng = 'Mismatch / Caution: PIN/OTP share panradho unexpected collect approve panradho safe illai.';
  }

  const actionDetection: ActionDetection = {
    action_code: actionCode,
    action_label_en: actionLabels[actionCode][0],
    action_label_ta: actionLabels[actionCode][1],
    action_label_tanglish: actionLabels[actionCode][2],
    claim_consistency: consistency,
    consistency_en: cEn,
    consistency_ta: cTa,
    consistency_tanglish: cTng,
    detected_facts: [
      'Processed 100% locally in your browser (nothing sent to any server).',
      indicators.filter((i) => i.weight > 0).length > 0
        ? `${indicators.filter((i) => i.weight > 0).length} rule-based warning pattern(s) detected.`
        : 'No built-in scam phrasing rule matched this input.',
    ],
    inferred_possibilities: indicators.filter((i) => i.weight > 0).map((i) => `${i.label}: ${i.explanation_en}`),
    unknown_information: [
      'Live bank/UPI account status and merchant legitimacy cannot be verified offline.',
      'No real transaction details were accessed.',
    ],
  };

  // Highlight matched phrases
  const matchedPhrases: MatchedPhrase[] = [];
  const seen = new Set<string>();
  for (const [re, sev, lbl] of PHRASE_RULES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const p = m[0].trim();
      if (p.length >= 3 && !seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        matchedPhrases.push({ phrase: p, start: m.index, end: m.index + p.length, severity: sev, label: lbl });
      }
    }
  }
  matchedPhrases.sort((a, b) => a.start - b.start);

  const credWarning = /\b(?:upi\s*pin|mpin|otp|cvv|password)\s*(?:is|:|=|-)?\s*\d{4,8}\b/i.test(text);

  const sEn =
    riskTier === 'HIGH'
      ? `High risk (${riskScore}/100): Strong warning signs detected. Do not enter your UPI PIN, share OTP, or approve unexpected requests.`
      : riskTier === 'SUSPICIOUS'
        ? `Suspicious (${riskScore}/100): Some caution indicators appeared. Pause and verify through an official app before acting.`
        : `Low observable risk (${riskScore}/100): No known scam rule triggered. This does NOT guarantee the payment is safe — verify the payee name and amount.`;

  const sTa =
    riskTier === 'HIGH'
      ? `அதிக ஆபத்து (${riskScore}/100): வலுவான மோசடி அறிகுறிகள் உள்ளன. UPI PIN/OTP பகிர வேண்டாம், பணம் செலுத்த வேண்டாம்.`
      : riskTier === 'SUSPICIOUS'
        ? `சந்தேகம் (${riskScore}/100): சில எச்சரிக்கை அறிகுறிகள் உள்ளன. அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும்.`
        : `குறைந்த ஆபத்து (${riskScore}/100): அறியப்பட்ட மோசடி அறிகுறி இல்லை. ஆனாலும் இது 100% பாதுகாப்பானது என்று அர்த்தமல்ல.`;

  const sTng =
    riskTier === 'HIGH'
      ? `High risk (${riskScore}/100): Strong scam signs irukku. UPI PIN/OTP yaarkittayum share pannadheenga.`
      : riskTier === 'SUSPICIOUS'
        ? `Suspicious (${riskScore}/100): Sila warning signs irukku. Official app-la verify pannitu mudivu edunga.`
        : `Low observable risk (${riskScore}/100): Known scam sign illai, aana idhu 100% safe endru artham illai. Payee peyar check pannunga.`;

  const recEn =
    riskTier === 'HIGH'
      ? 'Do not enter your PIN or click links. Verify via your bank’s official app or dial 1930 if money was already sent.'
      : 'Always double-check the registered payee name and exact amount inside your UPI app before approving.';
  const recTa =
    riskTier === 'HIGH'
      ? 'PIN உள்ளிடவோ இணைப்புகளைத் திறக்கவோ வேண்டாம். வங்கியின் அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும். பணம் இழந்தால் 1930 ஐ அழைக்கவும்.'
      : 'பணம் செலுத்தும் முன் UPI செயலியில் பதிவுசெய்யப்பட்ட பெயரையும் தொகையையும் சரிபார்க்கவும்.';
  const recTng =
    riskTier === 'HIGH'
      ? 'PIN podadheenga, link click pannadheenga. Official bank app-la verify pannunga. Panam poirundha 1930 call pannunga.'
      : 'Payment approve panradhukku munnaadi payee peyar matrum amount check pannunga.';

  return {
    scan_id: 0,
    scan_type: mode === 'url' ? 'url' : mode === 'message' ? 'message' : 'qr',
    risk_score: riskScore,
    risk_level: riskLevel,
    risk_tier: riskTier,
    scoring_method: 'offline_deterministic_rules',
    scoring_disclaimer: 'Illustrative 0–100 heuristic risk score (not a probability of fraud). Processed locally in your browser.',
    summary_en: sEn,
    summary_ta: sTa,
    summary_tanglish: sTng,
    recommendation_en: recEn,
    recommendation_ta: recTa,
    recommendation_tanglish: recTng,
    explanation_source: 'offline_rule_engine',
    indicators,
    campaign_matches: [],
    action_detection: actionDetection,
    matched_phrases: matchedPhrases,
    processing_mode: 'offline_local',
    raw_input_for_highlight: text,
    metadata,
    guardian_alert_sent: false,
    guardian_alert_status: '',
    credential_warning: credWarning,
    created_at: new Date().toISOString(),
  };
}
