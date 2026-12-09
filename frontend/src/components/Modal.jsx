import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import { Button } from './Button.jsx';
/** Built on the native <dialog>: focus is trapped, Esc closes, and the page behind is inert. */
export function Modal({ title, onClose, children, footer, wide }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        if (dialog && !dialog.open)
            dialog.showModal();
        return () => { if (dialog?.open)
            dialog.close(); };
    }, []);
    return (_jsx("dialog", { ref: ref, className: `modal ${wide ? 'modal--wide' : ''}`, "aria-labelledby": "modal-title", onCancel: (e) => { e.preventDefault(); onClose(); }, onClick: (e) => { if (e.target === ref.current)
            onClose(); }, children: _jsxs("div", { className: "modal__panel", children: [_jsxs("header", { className: "modal__header", children: [_jsx("h2", { id: "modal-title", children: title }), _jsx("button", { type: "button", className: "icon-btn", onClick: onClose, "aria-label": "Close", children: "\u00D7" })] }), _jsx("div", { className: "modal__body", children: children }), footer && _jsx("footer", { className: "modal__footer", children: footer })] }) }));
}
export function ConfirmDialog({ title, message, confirmLabel, danger, pending, error, onConfirm, onCancel }) {
    return (_jsx(Modal, { title: title, onClose: onCancel, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onCancel, disabled: pending, children: "Cancel" }), _jsx(Button, { variant: danger ? 'danger' : 'primary', onClick: onConfirm, loading: pending, children: confirmLabel })] }), children: _jsxs("div", { className: "stack", children: [_jsx("div", { children: message }), error && _jsx("div", { className: "alert alert--error", role: "alert", children: error })] }) }));
}
