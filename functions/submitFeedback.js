/**
 * submitFeedback: anyone with a valid App Check token can file a bug, idea,
 * or "this was confusing" note. The report is saved first. Email is best-effort
 * and only sends when Resend is configured.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { defineSecret, defineString } = require('firebase-functions/params');
const {
  FeedbackError,
  normalizeFeedbackInput,
  reporterKey,
  clientIp,
  nextRateWindow,
  emailSubject,
  emailText,
  feedbackConfigured,
} = require('./feedbackReport');

const resendApiKey = defineSecret('RESEND_API_KEY');
const feedbackToEmail = defineString('FEEDBACK_TO_EMAIL', { default: '' });
const feedbackFromEmail = defineString('FEEDBACK_FROM_EMAIL', { default: '' });

const ERROR_STATUS = {
  'invalid-kind': 'invalid-argument',
  'message-required': 'invalid-argument',
  'message-too-long': 'invalid-argument',
  'error-too-long': 'invalid-argument',
  'rate-limited': 'resource-exhausted',
};

const EMAIL_TIMEOUT_MS = 10_000;

function authProfile(request) {
  if (!request.auth) return {};
  const token = request.auth.token || {};
  const profile = { uid: request.auth.uid };
  if (typeof token.email === 'string' && token.email.trim()) profile.email = token.email.trim();
  if (typeof token.name === 'string' && token.name.trim()) profile.displayName = token.name.trim();
  return profile;
}

async function assertWithinRateLimit(db, key) {
  if (!key) return;
  const ref = db.collection('feedbackRate').doc(key);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data() : {};
    const next = nextRateWindow({
      now: Date.now(),
      windowStart: current.windowStart,
      count: current.count,
    });
    if (!next.allow) throw new FeedbackError('rate-limited');
    tx.set(ref, { windowStart: next.windowStart, count: next.count });
  });
}

async function sendFeedbackEmail({ apiKey, from, to, subject, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend ${res.status}: ${body.slice(0, 300)}`);
  }
}

async function maybeEmailFeedback(report, id) {
  let apiKey = '';
  try {
    apiKey = resendApiKey.value();
  } catch (err) {
    console.warn('feedback email skipped: RESEND_API_KEY is not available', err);
    return false;
  }
  const to = feedbackToEmail.value();
  const from = feedbackFromEmail.value();
  if (!feedbackConfigured({ apiKey, to, from })) {
    console.warn('feedback email skipped: set RESEND_API_KEY, FEEDBACK_TO_EMAIL, and FEEDBACK_FROM_EMAIL');
    return false;
  }
  const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || '';
  await sendFeedbackEmail({
    apiKey: apiKey.trim(),
    from: from.trim(),
    to: to.trim(),
    subject: emailSubject(report),
    text: emailText(report, { projectId, id }),
  });
  return true;
}

const submitFeedback = onCall(
  {
    region: 'us-central1',
    invoker: 'public',
    enforceAppCheck: true,
    timeoutSeconds: 30,
    memory: '256MiB',
    secrets: [resendApiKey],
  },
  async (request) => {
    let input;
    try {
      input = normalizeFeedbackInput(request.data);
    } catch (err) {
      if (err instanceof FeedbackError) {
        throw new HttpsError(ERROR_STATUS[err.code] || 'invalid-argument', err.code);
      }
      throw err;
    }

    const profile = authProfile(request);
    const db = getFirestore();
    try {
      await assertWithinRateLimit(db, reporterKey(profile.uid, clientIp(request)));
    } catch (err) {
      if (err instanceof FeedbackError) {
        throw new HttpsError(ERROR_STATUS[err.code] || 'invalid-argument', err.code);
      }
      console.error('submitFeedback rate limit failed', err);
      throw new HttpsError('unavailable', 'rate-limit-failed');
    }

    const report = {
      kind: input.kind,
      message: input.message,
      path: input.path,
      userAgent: input.userAgent,
      status: 'new',
      createdAt: FieldValue.serverTimestamp(),
      ...profile,
    };
    if (input.errorMessage) report.errorMessage = input.errorMessage;

    const ref = await db.collection('feedback').add(report);
    let emailed = false;
    try {
      emailed = await maybeEmailFeedback({ ...report, ...profile }, ref.id);
    } catch (err) {
      console.error('feedback email failed', ref.id, err);
    }
    console.log('feedback stored', ref.id, input.kind, emailed ? 'emailed' : 'saved-only');
    return { id: ref.id, emailed };
  }
);

module.exports = { submitFeedback };
