import { plainToInstance, Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUrl, Max, Min, MinLength, validateSync } from 'class-validator';

const toInt = ({ value }: { value: unknown }) => (value === undefined || value === '' ? undefined : Number(value));

/**
 * Environment contract. The app refuses to start if any of this is wrong, so a
 * misconfigured deployment fails loudly at boot instead of misbehaving at runtime.
 */
export class EnvVars {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string = 'development';

  @IsString()
  @MinLength(1, { message: 'DATABASE_URL is required' })
  DATABASE_URL!: string;

  @IsString()
  @MinLength(32, { message: 'JWT_ACCESS_SECRET must be at least 32 characters' })
  JWT_ACCESS_SECRET!: string;

  @IsString()
  JWT_ACCESS_EXPIRES_IN: string = '15m';

  @Transform(toInt) @IsInt() @Min(1) @Max(90)
  REFRESH_TOKEN_DAYS: number = 7;

  @Transform(toInt) @IsInt() @Min(5) @Max(1440)
  PASSWORD_RESET_MINUTES: number = 30;

  @IsUrl({ require_tld: false })
  FRONTEND_URL: string = 'http://localhost:5173';

  @IsUrl({ require_tld: false })
  ML_SERVICE_URL: string = 'http://127.0.0.1:8001';

  @Transform(toInt) @IsInt() @Min(1) @Max(65535)
  PORT: number = 3000;

  @IsIn(['true', 'false'])
  COOKIE_SECURE: string = 'false';

  /** Number of reverse-proxy hops to trust for client IPs (0 = none). */
  @IsOptional() @Transform(toInt) @IsInt() @Min(0) @Max(5)
  TRUST_PROXY: number = 0;
}

export function validateEnv(config: Record<string, unknown>): EnvVars {
  const env = plainToInstance(EnvVars, config, { enableImplicitConversion: false });
  const errors = validateSync(env, { skipMissingProperties: false });

  const problems = errors.flatMap((e) => Object.values(e.constraints ?? {}));

  if (/replace_with|change_me|changeme/i.test(env.JWT_ACCESS_SECRET ?? '')) {
    problems.push('JWT_ACCESS_SECRET still contains a placeholder value - generate a real secret');
  }
  if (env.NODE_ENV === 'production' && env.COOKIE_SECURE !== 'true') {
    problems.push('COOKIE_SECURE must be "true" in production (cookies must only travel over HTTPS)');
  }

  if (problems.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n  - ${problems.join('\n  - ')}\n\n` +
      `Generate a secret with:\n  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
    );
  }
  return env;
}
