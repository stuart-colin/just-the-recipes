import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FeedbackDialog } from '@/components/FeedbackDialog';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  reportOpen: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '', reportOpen: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.', reportOpen: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container mx-auto px-4 py-16 text-center space-y-4">
          <h2 className="text-2xl font-semibold">Something went wrong</h2>
          <p className="text-muted-foreground">{this.state.message}</p>
          <div className="flex items-center justify-center gap-2">
            <Button onClick={() => this.setState({ reportOpen: true })}>Report this</Button>
            <Button
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, message: '', reportOpen: false });
                window.location.assign('/');
              }}
            >
              Go home
            </Button>
          </div>
          <FeedbackDialog
            open={this.state.reportOpen}
            onOpenChange={(reportOpen) => this.setState({ reportOpen })}
            initialKind="bug"
            lockKind
            errorMessage={this.state.message}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
