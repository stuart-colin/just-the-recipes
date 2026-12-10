import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';
import type { FeedbackKind } from './feedbackReport';

export interface FeedbackPayload {
  kind: FeedbackKind;
  message: string;
  path: string;
  userAgent: string;
  errorMessage?: string;
}

export async function submitFeedback(payload: FeedbackPayload): Promise<void> {
  const call = httpsCallable<FeedbackPayload, { id: string }>(functions, 'submitFeedback');
  await call(payload);
}
