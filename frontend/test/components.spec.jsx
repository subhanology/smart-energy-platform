import { jsx as _jsx } from "react/jsx-runtime";
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DataTable } from './../src/components/DataTable.jsx';
import { Alert, Badge, ErrorState } from './../src/components/Feedback.jsx';
import { Field, FormError, TextInput } from './../src/components/Form.jsx';
import { Pagination } from './../src/components/Pagination.jsx';
import { ApiError } from './../src/lib/errors.js';
const html = (el) => renderToStaticMarkup(el);
test('Field shows the inline error and marks the field invalid', () => {
    const out = html(_jsx(Field, { label: "E-mail", error: "Enter a valid e-mail address.", required: true, children: _jsx(TextInput, {}) }));
    assert.match(out, /field--invalid/);
    assert.match(out, /role="alert"[^>]*>Enter a valid e-mail address\./);
});
test('FormError and ErrorState render only the safe message', () => {
    const err = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again in a moment.', requestId: 'r1' });
    assert.match(html(_jsx(FormError, { error: err })), /Something went wrong on our side/);
    assert.equal(html(_jsx(FormError, { error: null })), '');
    const state = html(_jsx(ErrorState, { error: new Error('SELECT * FROM "User" failed') }));
    assert.ok(!state.includes('SELECT'), 'raw error text leaked');
});
test('DataTable renders rows, an empty state, and labels cells for the mobile layout', () => {
    const cols = [{ header: 'Name', cell: (r) => r.n }];
    const rows = html(_jsx(DataTable, { rows: [{ n: 'Alpha' }], columns: cols, rowKey: (r) => r.n, emptyTitle: "Nothing" }));
    assert.match(rows, /data-label="Name"[^>]*>Alpha/);
    assert.match(html(_jsx(DataTable, { rows: [], columns: cols, rowKey: (r) => r.n, emptyTitle: "Nothing here", emptyHint: "Add one." })), /Nothing here/);
});
test('Pagination reports the range and disables the edges', () => {
    const first = html(_jsx(Pagination, { page: 1, pageSize: 25, total: 60, onChange: () => undefined }));
    assert.match(first, /1–25 of 60/);
    assert.match(first, /Page 1 of 3/);
    assert.match(first, /<button[^>]*disabled=""[^>]*>Previous/);
    assert.match(html(_jsx(Pagination, { page: 1, pageSize: 25, total: 3, onChange: () => undefined })), /3 records/);
});
test('Badge humanises statuses and Alert uses the right ARIA role', () => {
    assert.match(html(_jsx(Badge, { value: "NEEDS_REVIEW" })), /badge--amber[^>]*>Needs review/);
    assert.match(html(_jsx(Alert, { tone: "error", children: "x" })), /role="alert"/);
    assert.match(html(_jsx(Alert, { tone: "success", children: "x" })), /role="status"/);
});
