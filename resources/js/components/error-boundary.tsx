import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from '@/components/error-state';

type Props = {
    children: ReactNode;
};

type State = {
    hasError: boolean;
};

export class ErrorBoundary extends Component<Props, State> {
    state: State = {
        hasError: false,
    };

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
        console.error('Workspace UI error:', error, errorInfo);
    }

    private handleRetry = (): void => {
        this.setState({ hasError: false });
    };

    render(): ReactNode {
        if (this.state.hasError) {
            return (
                <div className="p-6">
                    <ErrorState
                        title="Kesalahan tampilan tak terduga"
                        description="Terjadi kesalahan tak terduga saat menampilkan bagian ini. Silakan coba muat ulang."
                        onRetry={this.handleRetry}
                    />
                </div>
            );
        }

        return this.props.children;
    }
}
