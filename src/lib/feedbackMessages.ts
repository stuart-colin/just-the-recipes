const FEEDBACK_CODES = [
  'invalid-kind',
  'message-required',
  'message-too-long',
  'error-too-long',
  'rate-limited',
] as const;

export type FeedbackCode = (typeof FEEDBACK_CODES)[number];

export function feedbackCodeFromError(error: unknown): FeedbackCode | 'unknown' {
  const message = error instanceof Error ? error.message : '';
  const found = FEEDBACK_CODES.find((code) => message === code || message.endsWith(` ${code}`));
  return found ?? 'unknown';
}

export function messageForFeedbackCode(code: string): string {
  switch (code) {
    case 'message-required':
      return 'Add a short note first.';
    case 'message-too-long':
    case 'error-too-long':
      return 'That note is too long. Shorten it and try again.';
    case 'rate-limited':
      return "That's a lot of reports in a short time. Try again in a little while.";
    case 'invalid-kind':
      return 'Choose bug, idea, or confusing, then try again.';
    default:
      return "Couldn't send that. Try again in a moment.";
  }
}
