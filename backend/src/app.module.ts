import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConsumptionModule } from './consumption/consumption.module';
import { BillingModule } from './billing/billing.module';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { validateEnv } from './config/env.validation';
import { MetersModule } from './meters/meters.module';
import { OrganizationStructureModule } from './organization-structure/organization-structure.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { PrismaModule } from './prisma/prisma.module';
import { ReadingsModule } from './readings/readings.module';
import { UsersModule } from './users/users.module';
import { BudgetsModule } from './budgets/budgets.module';
import { AlertsModule } from './alerts/alerts.module';
import { AiInsightsModule } from './ai-insights/ai-insights.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    OrganizationStructureModule,
    MetersModule,
    ReadingsModule,
    ConsumptionModule,
    BillingModule,
    BudgetsModule,
    AlertsModule,
    AiInsightsModule,
  ],
  providers: [
    // Authentication applies globally; organization scoping is enforced in each service.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
