import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { feedbackCodeFromError, messageForFeedbackCode } from '@/lib/feedbackMessages';
import {
  FEEDBACK_KIND_LABELS,
  FEEDBACK_KINDS,
  FEEDBACK_LIMITS,
  canSendFeedback,
  placeholderForKind,
  type FeedbackKind,
} from '@/lib/feedbackReport';
import { submitFeedback } from '@/lib/feedbackService';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind?: FeedbackKind;
  lockKind?: boolean;
  errorMessage?: string;
}

export function FeedbackDialog({
  open,
  onOpenChange,
  initialKind = 'bug',
  lockKind = false,
  errorMessage = '',
}: FeedbackDialogProps) {
  const location = useLocation();
  const [kind, setKind] = useState<FeedbackKind>(initialKind);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const crashReport = Boolean(errorMessage.trim());

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setMessage('');
    setFormError('');
    setSending(false);
  }, [open, initialKind]);

  const send = async () => {
    if (!canSendFeedback(message, errorMessage) || sending) return;
    setSending(true);
    setFormError('');
    try {
      await submitFeedback({
        kind,
        message: message.trim(),
        path: `${location.pathname}${location.search}`.slice(0, FEEDBACK_LIMITS.path),
        userAgent: navigator.userAgent.slice(0, FEEDBACK_LIMITS.userAgent),
        errorMessage: errorMessage.trim().slice(0, FEEDBACK_LIMITS.errorMessage),
      });
      toast.success('Sent. Thank you.');
      onOpenChange(false);
    } catch (err) {
      setFormError(messageForFeedbackCode(feedbackCodeFromError(err)));
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <DialogHeader>
            <DialogTitle>{crashReport ? 'Report this bug' : 'Send feedback'}</DialogTitle>
            <DialogDescription>
              {crashReport
                ? 'The error from this page is included. Add what you were doing if you want.'
                : 'A bug, an idea, or something that was confusing.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {!lockKind && (
              <div role="radiogroup" aria-label="What kind of feedback?" className="grid grid-cols-3 gap-2">
                {FEEDBACK_KINDS.map((option) => (
                  <Button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={kind === option}
                    variant={kind === option ? 'default' : 'outline'}
                    size="sm"
                    className="px-2"
                    onClick={() => setKind(option)}
                  >
                    {FEEDBACK_KIND_LABELS[option]}
                  </Button>
                ))}
              </div>
            )}
            {crashReport && (
              <p className="max-h-24 overflow-auto rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                {errorMessage.trim()}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="feedback-message">{crashReport ? 'Note' : 'Message'}</Label>
              <Textarea
                id="feedback-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={placeholderForKind(kind, crashReport)}
                maxLength={FEEDBACK_LIMITS.message}
                rows={4}
                required={!crashReport}
              />
            </div>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={sending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending || !canSendFeedback(message, errorMessage)}>
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
