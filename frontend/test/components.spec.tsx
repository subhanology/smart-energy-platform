import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DataTable } from '../src/components/DataTable';
import { Alert, Badge, ErrorState } from '../src/components/Feedback';
import { Field, FormError, TextInput } from '../src/components/Form';
import { Pagination } from '../src/components/Pagination';
import { ApiError } from '../src/lib/errors';

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

test('Field shows the inline error and marks the field invalid', () => {
  const out = html(<Field label="E-mail" error="Enter a valid e-mail address." required><TextInput /></Field>);
  assert.match(out, /field--invalid/);
  assert.match(out, /role="alert"[^>]*>Enter a valid e-mail address\./);
});

test('FormError and ErrorState render only the safe message', () => {
  const err = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again in a moment.', requestId: 'r1' });
  assert.match(html(<FormError error={err} />), /Something went wrong on our side/);
  assert.equal(html(<FormError error={null} />), '');
  const state = html(<ErrorState error={new Error('SELECT * FROM "User" failed')} />);
  assert.ok(!state.includes('SELECT'), 'raw error text leaked');
});

test('DataTable renders rows, an empty state, and labels cells for the mobile layout', () => {
  const cols = [{ header: 'Name', cell: (r: { n: string }) => r.n }];
  const rows = html(<DataTable rows={[{ n: 'Alpha' }]} columns={cols} rowKey={(r) => r.n} emptyTitle="Nothing" />);
  assert.match(rows, /data-label="Name"[^>]*>Alpha/);
  assert.match(html(<DataTable rows={[]} columns={cols} rowKey={(r) => r.n} emptyTitle="Nothing here" emptyHint="Add one." />), /Nothing here/);
});

test('Pagination reports the range and disables the edges', () => {
  const first = html(<Pagination page={1} pageSize={25} total={60} onChange={() => undefined} />);
  assert.match(first, /1–25 of 60/);
  assert.match(first, /Page 1 of 3/);
  assert.match(first, /<button[^>]*disabled=""[^>]*>Previous/);
  assert.match(html(<Pagination page={1} pageSize={25} total={3} onChange={() => undefined} />), /3 records/);
});

test('Badge humanises statuses and Alert uses the right ARIA role', () => {
  assert.match(html(<Badge value="NEEDS_REVIEW" />), /badge--amber[^>]*>Needs review/);
  assert.match(html(<Alert tone="error">x</Alert>), /role="alert"/);
  assert.match(html(<Alert tone="success">x</Alert>), /role="status"/);
});
