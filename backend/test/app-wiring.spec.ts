import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'z'.repeat(48),
});

let app: INestApplication;
let base = '';

before(async () => {
  // Import after env is set, because ConfigModule validates it at load time.
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/prisma/prisma.service');
  const { useBodyParsing } = await import('../src/common/http/body-parsing');
  const { createValidationPipe } = await import('../src/common/validation/validation.pipe');
  const { requestId } = await import('../src/common/middleware/request-context');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({ user: { findUnique: async () => null, findFirst: async () => null }, $connect: async () => undefined, $disconnect: async () => undefined })
    .compile();

  app = moduleRef.createNestApplication({ bodyParser: false });
  app.use(requestId);
  useBodyParsing(app);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(createValidationPipe());
  await app.listen(0);
  base = (await app.getUrl()).replace('[::1]', 'localhost');
});
after(() => app.close());

const post = (path: string, body: unknown) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('the full application graph boots (every module, guard and provider resolves)', () => {
  assert.ok(base.startsWith('http'));
});

test('every business endpoint requires authentication by default', async () => {
  for (const path of ['/users', '/organization', '/buildings', '/departments', '/meters', '/readings', '/auth/me']) {
    const r = await fetch(base + '/api/v1' + path);
    assert.equal(r.status, 401, `${path} should be protected`);
  }
});

test('login with an unknown user returns the generic credentials message', async () => {
  const r = await post('/api/v1/auth/login', { email: 'nobody@example.com', password: 'whatever' });
  assert.equal(r.status, 401);
  const body = await r.json();
  assert.equal(body.message, 'Invalid e-mail or password.');
});

test('login/register payloads are validated field by field', async () => {
  const r = await post('/api/v1/auth/register', { organizationName: 'X', fullName: '', email: 'bad', password: 'short' });
  assert.equal(r.status, 400);
  const body = await r.json();
  assert.equal(body.code, 'VALIDATION_ERROR');
  assert.ok(body.details.length >= 3);
});

test('forgot-password answers identically for unknown accounts and exposes no token', async () => {
  const r = await post('/api/v1/auth/forgot-password', { email: 'ghost@example.com' });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(await r.json()), ['message']);
});

test('refresh without a cookie is a clean 401', async () => {
  const r = await post('/api/v1/auth/refresh', {});
  assert.equal(r.status, 401);
});
