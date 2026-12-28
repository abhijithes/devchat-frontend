import { Component, type ReactNode } from "react";

interface Props {
    children: ReactNode;
    /** The screen is tried again when this changes, for example the address. */
    resetKey?: string;
}

/** Shows a message in place of a screen that failed, so that the rest of the app keeps working. */
class ErrorBoundary extends Component<Props, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidUpdate(previous: Props) {
        if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
    }

    render() {
        if (!this.state.failed) return this.props.children;

        return (
            <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center">
                <h1 className="heading">Something went wrong here</h1>
                <p className="text-zinc-500">Your data is safe. Reloading the page usually helps.</p>
                <button type="button" onClick={() => window.location.reload()} className="input-grad-btn mt-3 !px-5">
                    Reload
                </button>
            </div>
        );
    }
}

export default ErrorBoundary;
