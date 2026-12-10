import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { canSendFeedback, placeholderForKind } from './feedbackReport';

const require = createRequire(import.meta.url);
const {
  normalizeFeedbackInput,
  reporterKey,
  nextRateWindow,
  emailSubject,
  emailText,
  feedbackConfigured,
  FeedbackError,
  RATE_LIMIT,
  RATE_WINDOW_MS,
} = require('../../functions/feedbackReport.js');

describe('feedback form', () => {
  it('changes the prompt with the kind of report', () => {
    expect(placeholderForKind('bug', false)).toBe('What happened?');
    expect(placeholderForKind('idea', false)).toBe('What would you want?');
    expect(placeholderForKind('confusing', false)).toBe('What were you trying to do?');
    expect(placeholderForKind('bug', true)).toMatch(/optional/);
  });

  it('lets a crash report send with only the error attached', () => {
    expect(canSendFeedback('  ', 'Something broke')).toBe(true);
    expect(canSendFeedback('   ')).toBe(false);
    expect(canSendFeedback('The timer froze')).toBe(true);
  });
});

describe('normalizeFeedbackInput', () => {
  it('keeps a note and drops anything the client should not set', () => {
    const report = normalizeFeedbackInput({
      kind: 'idea',
      message: '  A grocery list  ',
      path: '/book/abc?x=1',
      userAgent: 'TestBrowser',
      email: 'spoof@example.com',
      uid: 'nope',
    });
    expect(report).toEqual({
      kind: 'idea',
      message: 'A grocery list',
      path: '/book/abc?x=1',
      userAgent: 'TestBrowser',
      errorMessage: '',
    });
  });

  it('accepts a crash report that has an error and no note', () => {
    const report = normalizeFeedbackInput({
      kind: 'bug',
      message: ' ',
      errorMessage: 'Cannot read title',
      path: 'https://evil.example',
    });
    expect(report.message).toBe('');
    expect(report.errorMessage).toBe('Cannot read title');
    expect(report.path).toBe('');
  });

  it('rejects an empty report and an unknown kind', () => {
    expect(() => normalizeFeedbackInput({ kind: 'bug', message: '  ' })).toThrow(FeedbackError);
    expect(() => normalizeFeedbackInput({ kind: 'other', message: 'Hello' })).toThrow(/invalid-kind/);
    expect(() => normalizeFeedbackInput({ kind: 'bug', message: 'x'.repeat(2001) })).toThrow(
      /message-too-long/
    );
  });
});

describe('feedback alerts', () => {
  it('puts the kind and the first line in the subject', () => {
    expect(emailSubject({ kind: 'confusing', message: 'Where is share?\nI looked in the header' })).toBe(
      'Confusing: Where is share?'
    );
    expect(emailSubject({ kind: 'bug', message: '', errorMessage: 'Boom' })).toBe('Bug: Boom');
    const longSubject = emailSubject({ kind: 'idea', message: 'a'.repeat(90) });
    expect(longSubject).toBe(`Idea: ${'a'.repeat(79)}...`);
  });

  it('includes who, the page, and a console link', () => {
    const text = emailText(
      {
        kind: 'bug',
        message: 'Share link is blank',
        path: '/s/pies/abc1234',
        userAgent: 'Browser',
        email: 'ada@example.com',
        displayName: 'Ada',
        uid: 'uid-1',
        errorMessage: '',
      },
      { projectId: 'just-the-recipes', id: 'doc1' }
    );
    expect(text).toContain('Ada <ada@example.com> (uid-1)');
    expect(text).toContain('/s/pies/abc1234');
    expect(text).toContain('/firestore/databases/-default-/data/~2Ffeedback~2Fdoc1');
  });

  it('names a signed-out visitor when there is no account', () => {
    expect(emailText({ kind: 'idea', message: 'Dark mode', path: '', userAgent: '' })).toContain(
      'Signed-out visitor'
    );
  });

  it('sends mail only when the key and both addresses are set', () => {
    expect(feedbackConfigured({ apiKey: 're_test', to: 'me@example.com', from: 'App <a@b.co>' })).toBe(
      true
    );
    expect(feedbackConfigured({ apiKey: '', to: 'me@example.com', from: 'App <a@b.co>' })).toBe(false);
    expect(feedbackConfigured({ apiKey: 're_test', to: '  ', from: 'App <a@b.co>' })).toBe(false);
  });
});

describe('feedback rate limit', () => {
  it('allows five reports an hour, then blocks until the window resets', () => {
    const start = 1_000_000;
    let window = nextRateWindow({ now: start, windowStart: 0, count: 0 });
    expect(window).toEqual({ allow: true, windowStart: start, count: 1 });
    for (let n = 2; n <= RATE_LIMIT; n += 1) {
      window = nextRateWindow({ now: start + n, windowStart: window.windowStart, count: window.count });
      expect(window.allow).toBe(true);
      expect(window.count).toBe(n);
    }
    const blocked = nextRateWindow({
      now: start + 10,
      windowStart: window.windowStart,
      count: window.count,
    });
    expect(blocked.allow).toBe(false);
    const reset = nextRateWindow({
      now: start + RATE_WINDOW_MS,
      windowStart: window.windowStart,
      count: window.count,
    });
    expect(reset).toEqual({ allow: true, windowStart: start + RATE_WINDOW_MS, count: 1 });
  });

  it('keys signed-in reports by account and hashes the address otherwise', () => {
    expect(reporterKey('user-1', '203.0.113.5')).toBe('uid:user-1');
    expect(reporterKey('', '203.0.113.5')).toMatch(/^ip:[a-f0-9]{24}$/);
    expect(reporterKey('', '203.0.113.5')).toBe(reporterKey('  ', '203.0.113.5'));
    expect(reporterKey('', '')).toBe('');
  });
});
