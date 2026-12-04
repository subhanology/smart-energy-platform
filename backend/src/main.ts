import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser = require('cookie-parser');
import { AppModule } from './app.module';
import { useBodyParsing } from './common/http/body-parsing';
import { requestId, securityHeaders } from './common/middleware/request-context';
import { createValidationPipe } from './common/validation/validation.pipe';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const config = app.get(ConfigService);
  const isProduction = config.get('NODE_ENV') === 'production';
  const port = config.get<number>('PORT', 3000);

  app.disable('x-powered-by');
  app.set('trust proxy', config.get<number>('TRUST_PROXY', 0)); // needed for correct client IPs behind a proxy
  app.use(requestId, securityHeaders(isProduction), cookieParser());
  useBodyParsing(app);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: config.getOrThrow<string>('FRONTEND_URL'), credentials: true, exposedHeaders: ['X-Request-Id'] });
  app.useGlobalPipes(createValidationPipe());
  app.enableShutdownHooks();

  await app.listen(port);
  new Logger('Bootstrap').log(`API listening on http://localhost:${port}/api/v1 (${isProduction ? 'production' : 'development'})`);
}

void bootstrap();
