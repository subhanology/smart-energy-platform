import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { IsEmail } from 'class-validator';
import { AuthGuard } from '../src/auth/auth.guard';
import { Public } from '../src/common/decorators/public.decorator';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { RateLimit, RateLimitGuard } from '../src/common/guards/rate-limit.guard';
import { useBodyParsing } from '../src/common/http/body-parsing';
import { requestId } from '../src/common/middleware/request-context';
import { StrongPassword } from '../src/common/validation/decorators';
import { ParseDatabaseUuidPipe } from '../src/common/validation/database-uuid.pipe';
import { createValidationPipe } from '../src/common/validation/validation.pipe';
import { PrismaService } from '../src/prisma/prisma.service';

class SignupDto {
  @IsEmail({}, { message: 'Enter a valid e-mail address.' }) email!: string;
  @StrongPassword() password!: string;
}

@Controller()
class DemoController {
  @Public() @Get('open') open() { return { ok: true }; }
  @Get('private') priv() { return { ok: true }; }
  @Get('organization-action') organizationAction() { return { ok: true }; }
  @Public() @Post('signup') signup(@Body() dto: SignupDto) { return dto.email; }
  @Get('item/:id') item(@Param('id', ParseUUIDPipe) id: string) { return id; }
  @Get('database-item/:id') databaseItem(@Param('id', ParseDatabaseUuidPipe) id: string) { return id; }
  @Public() @Get('dup') dup(): never {
    throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed on the fields: (`organizationId`,`code`)', {
      code: 'P2002', clientVersion: 'x', meta: { target: ['organizationId', 'code'] },
    });
  }
  @Public() @Get('boom') boom(): never { throw new Error('connection to server at "10.0.0.5" failed: password authentication failed for user "postgres"'); }
  @Public() @UseGuards(RateLimitGuard) @RateLimit(2, 60_000) @Get('limited') limited() { return { ok: true }; }
}

const users: Record<string, { id: string; organizationId: string; email: string; role: string }> = {
  userA: { id: 'a', organizationId: 'o', email: 'a@x.io', role: 'ORGANIZATION_USER' },
  userB: { id: 'v', organizationId: 'o', email: 'v@x.io', role: 'ORGANIZATION_USER' },
};

let app: INestApplication;
let base = '';
let jwt: JwtService;
const token = (u: 'userA' | 'userB') => jwt.sign({ sub: users[u].id, organizationId: 'o' });

before(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [JwtModule.register({ secret: 'x'.repeat(40), signOptions: { algorithm: 'HS256', expiresIn: '15m' } })],
    controllers: [DemoController],
    providers: [
      AuthGuard, RateLimitGuard,
      { provide: PrismaService, useValue: { user: { findFirst: async ({ where }: any) => Object.values(users).find((u) => u.id === where.id) ?? null } } },
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: APP_FILTER, useClass: AllExceptionsFilter },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ bodyParser: false });
  app.use(requestId);
  useBodyParsing(app);
  app.useGlobalPipes(createValidationPipe());
  await app.listen(0);
  base = await app.getUrl();
  jwt = app.get(JwtService);
});
after(() => app.close());

const call = (path: string, init: RequestInit & { user?: 'userA' | 'userB' } = {}) =>
  fetch(base.replace('[::1]', 'localhost') + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.user ? { Authorization: `Bearer ${token(init.user)}` } : {}) },
  });

test('routes are secure by default; @Public opts out', async () => {
  assert.equal((await call('/open')).status, 200);
  const r = await call('/private');
  assert.equal(r.status, 401);
  const body = await r.json();
  assert.equal(body.code, 'UNAUTHENTICATED');
  assert.ok(body.requestId && body.timestamp);
});

test('garbage and tampered tokens are rejected', async () => {
  const bad = await fetch(base.replace('[::1]', 'localhost') + '/private', { headers: { Authorization: 'Bearer not.a.jwt' } });
  assert.equal(bad.status, 401);
  const forged = jwt.sign({ sub: 'a', organizationId: 'o' }, { secret: 'y'.repeat(40) });
  assert.equal((await fetch(base.replace('[::1]', 'localhost') + '/private', { headers: { Authorization: `Bearer ${forged}` } })).status, 401);
});

test('the single ORGANIZATION_USER role gives organization users the same general access', async () => {
  assert.equal((await call('/organization-action', { user: 'userA' })).status, 200);
  assert.equal((await call('/organization-action', { user: 'userB' })).status, 200);
  assert.equal((await call('/private', { user: 'userB' })).status, 200);
});

test('validation errors are per-field, friendly, and never expose the regex', async () => {
  const r = await call('/signup', { method: 'POST', body: JSON.stringify({ email: 'nope', password: 'weak' }) });
  assert.equal(r.status, 400);
  const body = await r.json();
  assert.equal(body.code, 'VALIDATION_ERROR');
  assert.deepEqual(body.details.map((d: any) => d.field).sort(), ['email', 'password']);
  assert.ok(!JSON.stringify(body).includes('(?='), 'regex leaked');
  assert.match(body.details.find((d: any) => d.field === 'password').message, /12-72 characters/);
});

test('unknown properties are rejected (mass-assignment protection)', async () => {
  const r = await call('/signup', { method: 'POST', body: JSON.stringify({ email: 'a@b.co', password: 'Str0ng!Passw0rd', role: 'ADMIN' }) });
  assert.equal(r.status, 400);
});

test('malformed UUID path params give a clean 400 instead of a database error', async () => {
  const r = await call('/item/not-a-uuid', { user: 'userA' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).code, 'BAD_REQUEST');
});

test('malformed JSON bodies give a clean 400', async () => {
  const r = await call('/signup', { method: 'POST', body: '{"email": ' });
  assert.equal(r.status, 400);
  assert.match((await r.json()).message, /not valid JSON/);
});

test('Prisma unique violation becomes a friendly 409 naming the field, not the SQL', async () => {
  const r = await call('/dup');
  assert.equal(r.status, 409);
  const body = await r.json();
  assert.equal(body.code, 'CONFLICT');
  assert.equal(body.details[0].field, 'code');
  assert.ok(!/organizationId|Unique constraint/.test(JSON.stringify(body)));
});

test('unexpected errors return a generic 500 and leak nothing', async () => {
  const r = await call('/boom');
  assert.equal(r.status, 500);
  const text = await r.text();
  assert.ok(!/postgres|10\.0\.0\.5|password|stack/i.test(text.replace('Something went wrong', '')), text);
  assert.equal(JSON.parse(text).code, 'INTERNAL_ERROR');
});

test('unknown routes return a readable 404', async () => {
  const r = await call('/does-not-exist', { user: 'userA' });
  assert.equal(r.status, 404);
  assert.equal((await r.json()).message, 'That resource does not exist.');
});

test('rate limiter returns 429 with Retry-After after the limit', async () => {
  assert.equal((await call('/limited')).status, 200);
  assert.equal((await call('/limited')).status, 200);
  const r = await call('/limited');
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  assert.equal((await r.json()).code, 'RATE_LIMITED');
});


test('database UUID pipe accepts legacy PostgreSQL UUID-shaped IDs', async () => {
  const legacyId = '30f559f3-fc6f-e96b-4a51-080ee6fd0978';
  const accepted = await call('/database-item/' + legacyId, { user: 'userA' });
  assert.equal(accepted.status, 200);
  assert.equal(await accepted.text(), legacyId);
  const rejected = await call('/database-item/not-a-uuid', { user: 'userA' });
  assert.equal(rejected.status, 400);
});
