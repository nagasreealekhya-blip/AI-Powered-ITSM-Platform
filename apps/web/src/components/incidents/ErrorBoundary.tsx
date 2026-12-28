/**
 * Error Boundary — catches React errors in child components and displays a fallback UI.
 * Prevents a single component failure from crashing the entire application.
 */
import { Component, ReactNode, ErrorInfo } from 'react';
import { Alert, AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error boundary caught an error:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6 max-w-md w-full">
            <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400 mb-3" aria-hidden="true" />
            <h2 className="text-lg font-medium text-red-900 dark:text-red-100 mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-red-700 dark:text-red-300 mb-4">
              {this.state.error?.message || 'An unexpected error occurred.'}
            </p>
            <Button
              onClick={this.handleReset}
              className="w-full"
            >
              <RefreshCw className="mr-2 h-4 w-5" />
              Try again
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}