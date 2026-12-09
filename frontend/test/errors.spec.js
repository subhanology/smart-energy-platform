import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, apiErrorFromResponse, asApiError, getErrorMessage, MESSAGES, networkError } from './../src/lib/errors.js';
test('4xx envelope: user-safe message and per-field errors are kept', () => {
    const err = apiErrorFromResponse(400, {
        statusCode: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields and try again.',
        details: [{ field: 'email', message: 'Enter a valid e-mail address.' }, { field: 'email', message: 'ignored duplicate' }],
        requestId: 'req-1',
    });
    assert.equal(err.code, 'VALIDATION_ERROR');
    assert.equal(err.fieldErrors.email, 'Enter a valid e-mail address.');
    assert.equal(err.requestId, 'req-1');
});
test('5xx: the body is NEVER shown, even if it contains a message', () => {
    const err = apiErrorFromResponse(500, { code: 'INTERNAL_ERROR', message: 'PrismaClientKnownRequestError: relation "User" does not exist' });
    assert.equal(err.message, MESSAGES.server);
    assert.ok(!err.message.includes('Prisma'));
});
test('non-envelope bodies (HTML pages, proxies, odd JSON) are discarded', () => {
    assert.equal(apiErrorFromResponse(502, undefined).message, MESSAGES.server);
    assert.equal(apiErrorFromResponse(400, { error: 'Bad Request', stack: 'at foo (/srv/app.js:1)' }).message, MESSAGES.badRequest);
    assert.equal(apiErrorFromResponse(403, 'nginx says no').message, MESSAGES.forbidden);
    assert.equal(apiErrorFromResponse(404, null).message, MESSAGES.notFound);
    assert.equal(apiErrorFromResponse(429, {}).message, MESSAGES.tooMany);
});
test('over-long server messages are capped', () => {
    const err = apiErrorFromResponse(400, { code: 'BAD_REQUEST', message: 'x'.repeat(5000) });
    assert.ok(err.message.length <= 300);
});
test('anything thrown becomes a safe ApiError; raw exception text never reaches the UI', () => {
    assert.equal(getErrorMessage(new TypeError("Cannot read properties of undefined (reading 'foo')")), MESSAGES.unknown);
    assert.equal(getErrorMessage('boom'), MESSAGES.unknown);
    assert.equal(getErrorMessage(networkError()), MESSAGES.network);
    const api = new ApiError({ status: 409, code: 'CONFLICT', message: 'Already exists.' });
    assert.equal(asApiError(api), api);
});
