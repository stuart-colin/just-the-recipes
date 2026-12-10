import { describe, expect, it } from 'vitest';
import { feedbackCodeFromError, messageForFeedbackCode } from './feedbackMessages';

describe('feedbackMessages', () => {
  it('reads a callable error code from the message', () => {
    expect(feedbackCodeFromError(new Error('rate-limited'))).toBe('rate-limited');
    expect(feedbackCodeFromError(new Error('message-required'))).toBe('message-required');
    expect(feedbackCodeFromError(new Error('internal'))).toBe('unknown');
  });

  it('asks for a shorter note, and a pause after too many reports', () => {
    expect(messageForFeedbackCode('message-too-long')).toMatch(/Shorten/);
    expect(messageForFeedbackCode('rate-limited')).toMatch(/little while/);
    expect(messageForFeedbackCode('unknown')).toMatch(/Try again/);
  });
});
