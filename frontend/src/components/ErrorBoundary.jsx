import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Component } from 'react';
/** Last line of defence: a rendering bug shows a calm message, never a blank page or a stack trace. */
export class ErrorBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    componentDidCatch(error, info) {
        // Detail goes to the developer console only, never to the screen.
        console.error('UI error:', error, info.componentStack);
    }
    render() {
        if (!this.state.failed)
            return this.props.children;
        return (_jsxs("div", { className: "state state--page", role: "alert", children: [_jsx("p", { className: "state__title", children: "Something went wrong" }), _jsx("p", { className: "muted", children: "An unexpected problem occurred. Reloading the page usually fixes it." }), _jsx("button", { type: "button", className: "btn btn--primary btn--md", onClick: () => window.location.reload(), children: "Reload page" })] }));
    }
}
