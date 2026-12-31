import type { ScoredDocument } from './ai.types';

/**
 * Deterministic, dependency-free ITSM intelligence. This is the guaranteed
 * offline "model": keyword/statistical NLP + ITIL heuristics. Remote LLMs are
 * optional enhancements, never a single point of failure.
 */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'of', 'to', 'in', 'on', 'for', 'with', 'is', 'are',
  'was', 'were', 'be', 'been', 'being', 'it', 'this', 'that', 'these', 'those', 'i', 'we', 'they', 'my',
  'our', 'your', 'you', 'me', 'us', 'at', 'by', 'from', 'as', 'not', 'no', 'can', 'cannot', 'cant', 'will',
  'would', 'should', 'could', 'do', 'does', 'did', 'done', 'have', 'has', 'had', 'having', 'so', 'very',
]);

export function tokens(text: string): string[] {
  return (text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function termFrequency(text: string): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens(text)) tf.set(t, (tf.get(t) ?? 0) + 1);
  return tf;
}

export function cosineSimilarity(a: string, b: string): number {
  const tfA = termFrequency(a);
  const tfB = termFrequency(b);
  if (!tfA.size || !tfB.size) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of tfA) {
    normA += v * v;
    const other = tfB.get(k);
    if (other) dot += v * other;
  }
  for (const v of tfB.values()) normB += v * v;
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function jaccardSimilarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

const CATEGORY_SIGNALS: Record<string, string[]> = {
  Network: ['vpn', 'wifi', 'wi-fi', 'network', 'internet', 'dns', 'dhcp', 'router', 'switch', 'firewall', 'latency', 'packet', 'connectivity', 'ethernet', 'proxy', 'lan', 'wan', 'outage'],
  Hardware: ['laptop', 'desktop', 'monitor', 'keyboard', 'mouse', 'printer', 'hardware', 'screen', 'battery', 'charger', 'dock', 'headset', 'webcam', 'device', 'fan', 'disk', 'drive', 'motherboard'],
  Software: ['install', 'application', 'software', 'app', 'crash', 'error', 'bug', 'update', 'upgrade', 'license', 'excel', 'outlook', 'teams', 'browser', 'chrome', 'edge', 'plugin', 'launch', 'freeze', 'slow'],
  Access: ['password', 'login', 'signin', 'sign-in', 'account', 'locked', 'lockout', 'mfa', '2fa', 'permission', 'access', 'unlock', 'credential', 'sso', 'authentication', 'reset'],
  Email: ['email', 'mailbox', 'outlook', 'smtp', 'imap', 'spam', 'inbox', 'attachment', 'distribution', 'calendar invite', 'send', 'receive mail'],
  Security: ['virus', 'malware', 'ransomware', 'phishing', 'breach', 'suspicious', 'hack', 'compromised', 'security', 'vulnerability', 'certificate', 'expired cert', 'data leak'],
  Database: ['database', 'sql', 'oracle', 'postgres', 'mysql', 'query', 'deadlock', 'replication', 'backup', 'tablespace', 'connection pool', 'db'],
  Cloud: ['aws', 'azure', 'gcp', 'cloud', 's3', 'ec2', 'storage account', 'subscription', 'tenant', 'm365', 'office 365', 'sharepoint', 'onedrive'],
  Printing: ['print', 'printer', 'toner', 'paper jam', 'scan', 'scanner', 'queue'],
};

export interface Classification {
  category: string;
  confidence: number;
  scores: Record<string, number>;
}

export function classifyText(text: string): Classification {
  const haystack = ` ${(text ?? '').toLowerCase()} `;
  const scores: Record<string, number> = {};
  let best = 'Other';
  let bestScore = 0;

  for (const [category, signals] of Object.entries(CATEGORY_SIGNALS)) {
    let score = 0;
    for (const signal of signals) {
      if (haystack.includes(signal)) score += signal.includes(' ') ? 2 : 1;
    }
    scores[category] = score;
    if (score > bestScore) {
      bestScore = score;
      best = category;
    }
  }
  const confidence = bestScore === 0 ? 0.35 : Math.min(0.96, 0.55 + bestScore * 0.12);
  if (bestScore === 0) best = 'Other';
  return { category: best, confidence: Math.round(confidence * 100) / 100, scores };
}

// ---------------------------------------------------------------------------
// Priority / impact / urgency heuristics
// ---------------------------------------------------------------------------

const CRITICAL_SIGNALS = ['all users', 'entire company', 'production', 'outage', 'down', 'cannot work', "can't work", 'data loss', 'breach', 'ransomware', 'security incident', 'ceo', 'cfo', 'deadline', 'revenue', 'customer facing', 'hospital', 'factory'];
const HIGH_SIGNALS = ['multiple users', 'team', 'department', 'urgent', 'asap', 'immediately', 'critical', 'major', 'blocked', 'cannot access', 'unable to', 'vpn', 'email down'];

export function assessSeverity(text: string): {
  impact: 'LOW' | 'MEDIUM' | 'HIGH';
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  reasons: string[];
} {
  const t = (text ?? '').toLowerCase();
  const reasons: string[] = [];
  const criticalHits = CRITICAL_SIGNALS.filter((s) => t.includes(s));
  const highHits = HIGH_SIGNALS.filter((s) => t.includes(s));

  let impact: 'LOW' | 'MEDIUM' | 'HIGH' = 'MEDIUM';
  let urgency: 'LOW' | 'MEDIUM' | 'HIGH' = 'MEDIUM';

  if (criticalHits.length) {
    impact = 'HIGH';
    urgency = 'HIGH';
    reasons.push(`Critical signals: ${criticalHits.slice(0, 3).join(', ')}`);
  } else if (highHits.length >= 2) {
    impact = 'HIGH';
    urgency = 'MEDIUM';
    reasons.push(`High-impact signals: ${highHits.slice(0, 3).join(', ')}`);
  } else if (highHits.length === 1) {
    impact = 'MEDIUM';
    urgency = 'HIGH';
    reasons.push(`Urgency signal: ${highHits[0]}`);
  } else {
    impact = 'LOW';
    urgency = 'LOW';
    reasons.push('No broad-impact or urgency signals detected');
  }

  const matrix: Record<string, Record<string, 'P1' | 'P2' | 'P3' | 'P4'>> = {
    HIGH: { HIGH: 'P1', MEDIUM: 'P1', LOW: 'P2' },
    MEDIUM: { HIGH: 'P1', MEDIUM: 'P2', LOW: 'P3' },
    LOW: { HIGH: 'P2', MEDIUM: 'P3', LOW: 'P4' },
  };
  return { impact, urgency, priority: matrix[impact][urgency], reasons };
}

// ---------------------------------------------------------------------------
// Summarization (extractive)
// ---------------------------------------------------------------------------

export function summarize(text: string, maxSentences = 2): string {
  const sentences = (text ?? '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  if (!sentences.length) return (text ?? '').slice(0, 220);
  const tf = termFrequency(text);
  const scored = sentences.map((s, i) => {
    const words = tokens(s);
    const score = words.reduce((acc, w) => acc + (tf.get(w) ?? 0), 0) / Math.sqrt(words.length || 1);
    return { s, i, score };
  });
  const picked = scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.i - b.i);
  return picked.map((p) => p.s).join(' ');
}

// ---------------------------------------------------------------------------
// Retrieval scoring (lexical BM25-lite with field weights)
// ---------------------------------------------------------------------------

export function scoreDocuments(query: string, docs: ScoredDocument[], topK = 5): ScoredDocument[] {
  const qTokens = tokens(query);
  if (!qTokens.length) return [];
  const qSet = new Set(qTokens);
  const scored = docs.map((doc) => {
    const titleTf = termFrequency(doc.title);
    const bodyTf = termFrequency(doc.content);
    let score = 0;
    for (const t of qSet) {
      score += (titleTf.get(t) ?? 0) * 3;
      score += bodyTf.get(t) ?? 0;
    }
    const q = query.toLowerCase().trim();
    if (q.length > 4 && doc.title.toLowerCase().includes(q)) score += 6;
    return { ...doc, score: Math.round(score * 100) / 100 };
  });
  return scored.filter((d) => d.score > 0).sort((a, b) => b.score - a.score).slice(0, topK);
}

// ---------------------------------------------------------------------------
// Runbooks per category (used by troubleshooting assistant)
// ---------------------------------------------------------------------------

export const RUNBOOKS: Record<string, string[]> = {
  Network: [
    'Confirm whether the issue affects one device or multiple users; capture the exact error and location.',
    'Have the user disconnect/reconnect Wi-Fi or VPN and retry; verify other websites load.',
    'Check DNS resolution and the default gateway; renew the DHCP lease if needed.',
    'Verify VPN service status, MFA prompts and account lock state in the identity system.',
    'If multiple users are affected, check network monitoring and raise a network problem.',
  ],
  Hardware: [
    'Identify the device model, asset tag and exact symptom (lights, beeps, messages).',
    'Run hardware diagnostics and check cable, charger and dock connections.',
    'Test with a known-good peripheral to isolate the fault.',
    'If under warranty, prepare repair/replacement and update the CMDB asset state.',
  ],
  Software: [
    'Record application version, OS version and the exact error text/screenshot.',
    'Fully restart the application and, if needed, the device.',
    'Check for pending updates and known issues in the knowledge base.',
    'Repair or reinstall the application with elevated rights; verify profile/permissions.',
  ],
  Access: [
    'Verify the user identity and confirm the account is active and unlocked.',
    'Check MFA registration and recent failed sign-ins in the audit log.',
    'Reset the password or unlock the account following identity verification.',
    'Validate group/role membership for the requested resource and test access.',
  ],
  Email: [
    'Confirm whether sending, receiving or both are affected and whether webmail works.',
    'Check mailbox quota, rules/forwarding and client authentication.',
    'Verify mail flow and spam/quarantine for the affected address.',
    'Recreate the mail profile if only the desktop client fails.',
  ],
  Security: [
    'Isolate the affected device from the network without powering it off.',
    'Collect screenshots, process names and timestamps; preserve logs.',
    'Run the endpoint security scan and update signatures.',
    'Escalate to security and open a security incident; reset credentials if needed.',
  ],
  Database: [
    'Capture the exact error, SQL state and time of occurrence.',
    'Check instance health, connections, blocking locks and tablespace usage.',
    'Review recent deployments/jobs and replication lag.',
    'Engage the DBA on call and attach query/execution details to the problem.',
  ],
  Cloud: [
    'Confirm the cloud tenant/subscription and region affected.',
    'Check the cloud status page and service health alerts.',
    'Validate identity, roles, quotas and network/security-group changes.',
    'Review recent deployments and roll back if correlated with the change.',
  ],
  Printing: [
    'Check printer power, network connectivity, paper and toner.',
    'Clear the print queue and restart the print spooler.',
    'Verify the correct driver and default printer; re-add the printer if needed.',
  ],
  Other: [
    'Gather clear reproduction steps, expected vs actual result and impact.',
    'Search the knowledge base and similar incidents for known solutions.',
    'Assign to the appropriate support group with all diagnostic details.',
    'Document findings and, if unresolved, escalate with the collected diagnostics.',
  ],
};

export function runbookFor(category?: string | null): string[] {
  return (category && RUNBOOKS[category]) || RUNBOOKS.Other;
}
