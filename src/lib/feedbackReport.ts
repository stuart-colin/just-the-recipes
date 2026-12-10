export const FEEDBACK_KINDS = ['bug', 'idea', 'confusing'] as const;

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  bug: 'Bug',
  idea: 'Idea',
  confusing: 'Confusing',
};

/** Keep these ceilings aligned with functions/feedbackReport.js */
export const FEEDBACK_LIMITS = {
  message: 2000,
  path: 500,
  userAgent: 300,
  errorMessage: 500,
} as const;

export function placeholderForKind(kind: FeedbackKind, hasError: boolean): string {
  if (hasError) return 'What were you doing? (optional)';
  switch (kind) {
    case 'bug':
      return 'What happened?';
    case 'idea':
      return 'What would you want?';
    case 'confusing':
      return 'What were you trying to do?';
  }
}

export function canSendFeedback(message: string, errorMessage?: string): boolean {
  return message.trim().length > 0 || Boolean(errorMessage?.trim());
}
