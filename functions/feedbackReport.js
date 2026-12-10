/**
 * Pure checks for feedback reports. The callable is the only writer;
 * clients cannot invent uid, email, or status.
 */

const { createHash } = require('crypto');

const KINDS = ['bug', 'idea', 'confusing'];
const KIND_LABELS = { bug: 'Bug', idea: 'Idea', confusing: 'Confusing' };

const LIMITS = {
  message: 2000,
  path: 500,
  userAgent: 300,
  errorMessage: 500,
};

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;

class FeedbackError extends Error {
  constructor(code) {
    super(code);
    this.name = 'FeedbackError';
    this.code = code;
  }
}

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizePath(value) {
  const trimmed = asTrimmedString(value).replace(/[\u0000-\u001F\u007F]/g, '');
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '';
  return trimmed.slice(0, LIMITS.path);
}

function clip(value, max) {
  const trimmed = asTrimmedString(value);
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

/**
 * @param {unknown} data
 * @returns {{ kind: string, message: string, path: string, userAgent: string, errorMessage: string }}
 */
function normalizeFeedbackInput(data) {
  const body = data && typeof data === 'object' ? data : {};
  const kind = body.kind;
  if (!KINDS.includes(kind)) throw new FeedbackError('invalid-kind');

  const message = asTrimmedString(body.message);
  const errorMessage = asTrimmedString(body.errorMessage);
  if (message.length > LIMITS.message) throw new FeedbackError('message-too-long');
  if (errorMessage.length > LIMITS.errorMessage) throw new FeedbackError('error-too-long');
  if (!message && !errorMessage) throw new FeedbackError('message-required');

  return {
    kind,
    message,
    path: sanitizePath(body.path),
    userAgent: clip(body.userAgent, LIMITS.userAgent),
    errorMessage,
  };
}

/**
 * Signed-in reports are limited per account. Signed-out reports share a
 * hashed address so one visitor cannot flood the inbox. No key means we
 * cannot tell callers apart, so App Check is the remaining limit.
 */
function reporterKey(uid, ip) {
  if (typeof uid === 'string' && uid.trim()) return `uid:${uid.trim()}`;
  if (typeof ip !== 'string' || !ip.trim()) return '';
  const hash = createHash('sha256').update(ip.trim()).digest('hex').slice(0, 24);
  return `ip:${hash}`;
}

function clientIp(request) {
  const raw = request?.rawRequest;
  if (!raw) return '';
  const forwarded = raw.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return typeof raw.ip === 'string' ? raw.ip : '';
}

function nextRateWindow({ now, windowStart, count, limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS }) {
  const start = Number(windowStart) || 0;
  const used = Number(count) || 0;
  if (!start || now - start >= windowMs) {
    return { allow: true, windowStart: now, count: 1 };
  }
  if (used >= limit) return { allow: false, windowStart: start, count: used };
  return { allow: true, windowStart: start, count: used + 1 };
}

function subjectLine(text) {
  const first = text.split('\n')[0].replace(/\s+/g, ' ').trim();
  if (first.length <= 80) return first;
  return `${first.slice(0, 79)}...`;
}

function emailSubject(report) {
  const label = KIND_LABELS[report.kind] || 'Feedback';
  const source = report.message || report.errorMessage || 'New report';
  return `${label}: ${subjectLine(source)}`;
}

function emailText(report, { projectId, id } = {}) {
  const who = report.email
    ? `${report.displayName || 'Signed-in user'} <${report.email}>${report.uid ? ` (${report.uid})` : ''}`
    : 'Signed-out visitor';
  const lines = [
    report.message || '(no note)',
    '',
    `Kind: ${report.kind}`,
    `Who: ${who}`,
    `Page: ${report.path || '(unknown)'}`,
    `Browser: ${report.userAgent || '(unknown)'}`,
  ];
  if (report.errorMessage) lines.push(`Error: ${report.errorMessage}`);
  const url = firestoreConsoleUrl(projectId, id);
  if (url) lines.push('', url);
  return lines.join('\n');
}

function firestoreConsoleUrl(projectId, id) {
  if (!projectId || !id) return '';
  return `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/firestore/databases/-default-/data/~2Ffeedback~2F${encodeURIComponent(id)}`;
}

function feedbackConfigured({ apiKey, to, from }) {
  return Boolean(asTrimmedString(apiKey) && asTrimmedString(to) && asTrimmedString(from));
}

module.exports = {
  KINDS,
  LIMITS,
  RATE_LIMIT,
  RATE_WINDOW_MS,
  FeedbackError,
  normalizeFeedbackInput,
  reporterKey,
  clientIp,
  nextRateWindow,
  emailSubject,
  emailText,
  firestoreConsoleUrl,
  feedbackConfigured,
};
