/* Offline local analyzer for KAAVAL Quick Shield Chrome Extension.
 * Never transmits user text or URLs over the network.
 */

function kaavalAnalyzeLocal(rawInput) {
  const text = String(rawInput || '').trim();
  const lower = text.toLowerCase();
  const findings = [];
  let score = 0;

  const rules = [
    {
      label: 'UPI PIN Request',
      weight: 42,
      re: /(?:enter|share|send|type|anuppunga|podunga).{0,30}(?:upi\s*pin|mpin|pin)|(?:upi\s*pin).{0,25}(?:refund|receive|immediately|கேட்க|அனுப்ப)/i,
    },
    {
      label: 'OTP / Code Request',
      weight: 38,
      re: /(?:share|send|tell|read|sollunga|anuppunga).{0,25}(?:otp|cvv|password|6[\s-]?digit)/i,
    },
    {
      label: 'Remote Access App',
      weight: 40,
      re: /\b(?:anydesk|teamviewer|quicksupport|screen\s*share)\b/i,
    },
    {
      label: 'Account Block / Threat',
      weight: 22,
      re: /(?:account|bank|upi|electricity|power).{0,35}(?:blocked|suspended|disconnected|block\s+aagum|cut\s+aagum)|முடக்கப்படும்|துண்டிக்கப்படும்/i,
    },
    {
      label: 'Urgency Pressure',
      weight: 14,
      re: /\b(?:immediately|urgent|urgently|right\s+now|tonight|udane|within\s+\d+\s*(?:min|hr|hour|hours))\b|உடனடியாக/i,
    },
    {
      label: 'Refund / Cashback Bait',
      weight: 24,
      re: /(?:receive|claim|get|varum).{0,25}(?:refund|cashback|prize|lottery)|பணம்\s*பெற|ரீஃபண்ட்/i,
    },
    {
      label: 'Collect Request / Fee',
      weight: 28,
      re: /upi:\/\/collect|\b(?:collect\s+request|registration\s+fee)\b/i,
    },
  ];

  // Static URL checks
  if (/^https?:\/\//i.test(text) || /https?:\/\//i.test(text)) {
    if (/http:\/\//i.test(text)) {
      findings.push({ label: 'Unencrypted HTTP Link', weight: 16 });
      score += 16;
    }
    if (/\.(xyz|top|click|zip|gq|tk|ml|ga|cf|live|icu)\b/i.test(text)) {
      findings.push({ label: 'High-Abuse Domain Ending', weight: 18 });
      score += 18;
    }
    if (/https?:\/\/\d{1,3}(\.\d{1,3}){3}/i.test(text)) {
      findings.push({ label: 'Raw IP Address URL', weight: 30 });
      score += 30;
    }
  }

  for (const r of rules) {
    if (r.re.test(text)) {
      findings.push({ label: r.label, weight: r.weight });
      score += r.weight;
    }
  }

  const hasCred = findings.some((f) => f.label.includes('PIN') || f.label.includes('OTP') || f.label.includes('Remote'));
  const hasPressure = findings.some((f) => f.label.includes('Threat') || f.label.includes('Urgency') || f.label.includes('Refund'));
  if (hasCred && hasPressure && score < 76) score = 76;
  score = Math.max(0, Math.min(100, score));

  const tier = score >= 50 ? 'HIGH' : score >= 25 ? 'SUSPICIOUS' : 'LOW';
  const claimsReceive = /refund|cashback|prize|receive|claim|varum|பணம்\s*பெற/i.test(lower);
  const action = findings.some((f) => f.label.includes('Collect'))
    ? 'UPI collect request (pulls money on approval)'
    : hasCred
      ? 'Potential payment authorisation (PIN/OTP)'
      : claimsReceive
        ? 'Refund / receiving money claim'
        : 'Unable to determine exact payment action';

  const consistency =
    claimsReceive && (hasCred || action.includes('collect'))
      ? 'MISMATCH'
      : hasCred || action.includes('collect')
        ? 'MISMATCH / CAUTION'
        : 'UNCLEAR';

  const ta =
    tier === 'HIGH'
      ? 'அதிக ஆபத்து: பணம் பெற UPI PIN / OTP தேவையில்லை. உடனடியாக நிறுத்தி அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும்.'
      : tier === 'SUSPICIOUS'
        ? 'சந்தேகம்: சில எச்சரிக்கை அறிகுறிகள் உள்ளன. அவசரப்படாமல் சரிபார்க்கவும்.'
        : 'குறைந்த அறிகுறி: அறியப்பட்ட மோசடிச் சொல் இல்லை. ஆனாலும் இது 100% பாதுகாப்பானது என்று அர்த்தமல்ல.';

  return { score, tier, action, consistency, findings, ta };
}
