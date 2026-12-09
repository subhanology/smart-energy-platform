import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeRedirectTarget } from '../src/lib/redirect.js';
import { formatNumber, humanize, toLocalInputValue } from './../src/lib/format.js';
import { omitEmpty } from './../src/lib/hooks.js';
import { can } from './../src/lib/permissions.js';
test('safeRedirectTarget blocks open redirects', () => {
    assert.equal(safeRedirectTarget('/meters?x=1'), '/meters?x=1');
    assert.equal(safeRedirectTarget('https://evil.example'), '/');
    assert.equal(safeRedirectTarget('//evil.example'), '/');
    assert.equal(safeRedirectTarget('/\\evil.example'), '/');
    assert.equal(safeRedirectTarget(null), '/');
});
test('all authenticated organization users share the same application permissions', () => {
    assert.equal(can('ORGANIZATION_USER', 'users.manage'), true);
    assert.equal(can('ORGANIZATION_USER', 'readings.write'), true);
    assert.equal(can('ORGANIZATION_USER', 'meters.edit'), true);
    assert.equal(can(undefined, 'meters.edit'), false);
});
test('formatting helpers', () => {
    assert.equal(humanize('UNDER_MAINTENANCE'), 'Under maintenance');
    assert.equal(formatNumber(null), '—');
    assert.equal(formatNumber('1234.56789'), new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(1234.5679));
    assert.match(toLocalInputValue(new Date(2026, 0, 5, 9, 7)), /^2026-01-05T09:07$/);
});
test('omitEmpty drops blank strings but keeps zero and false', () => {
    assert.deepEqual(omitEmpty({ a: '', b: 'x', c: 0, d: false, e: undefined }), { b: 'x', c: 0, d: false });
});
