import type { ReactElement } from 'react';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage';
import { MetersPage } from '../features/meters/MetersPage';
import { OrganizationPage } from '../features/organization/OrganizationPage';
import { ReadingsPage } from '../features/readings/ReadingsPage';
import { ConsumptionPage } from '../features/consumption/ConsumptionPage';
import { BillingPage } from '../features/billing/BillingPage';
import { BuildingsPage } from '../features/structure/BuildingsPage';
import { DepartmentsPage } from '../features/structure/DepartmentsPage';
import { UsersPage } from '../features/users/UsersPage';
import { BudgetsPage } from '../features/budgets/BudgetsPage';
import { AlertsPage } from '../features/alerts/AlertsPage';
import { AnalyticsPage } from '../features/analytics/AnalyticsPage';
import { EfficiencyReportPage } from '../features/efficiency/EfficiencyReportPage';
import { AIInsightsPage } from '../features/ai-insights/AIInsightsPage';
import type { Permission } from '../lib/permissions';

export interface AppRoute {
  path: string;
  title: string;
  element: ReactElement;
  /** Sidebar section. Omit to keep the route out of the navigation. */
  group?: 'Overview' | 'Organization' | 'Energy' | 'Finance';
  /** Users without this permission see a "no access" page instead. */
  permission?: Permission;
}

export const publicRoutes: AppRoute[] = [
  { path: '/login', title: 'Sign in', element: <LoginPage /> },
  { path: '/register', title: 'Create workspace', element: <RegisterPage /> },
  { path: '/forgot-password', title: 'Reset password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', title: 'Choose a new password', element: <ResetPasswordPage /> },
];

/** Adding a module screen = adding one line here. */
export const privateRoutes: AppRoute[] = [
  { path: '/', title: 'Dashboard', group: 'Overview', element: <DashboardPage /> },
  { path: '/organization', title: 'Organization', group: 'Organization', element: <OrganizationPage /> },
  { path: '/buildings', title: 'Buildings', group: 'Organization', element: <BuildingsPage /> },
  { path: '/departments', title: 'Departments', group: 'Organization', element: <DepartmentsPage /> },
  { path: '/users', title: 'Users', group: 'Organization', permission: 'users.manage', element: <UsersPage /> },
  { path: '/meters', title: 'Meters', group: 'Energy', element: <MetersPage /> },
  { path: '/readings', title: 'Readings', group: 'Energy', element: <ReadingsPage /> },
  { path: '/consumption', title: 'Energy monitoring', group: 'Energy', element: <ConsumptionPage /> },
  { path: '/billing', title: 'Utility billing', group: 'Energy', element: <BillingPage /> },
  { path: '/budgets', title: 'Department budgets', group: 'Finance', element: <BudgetsPage /> },
  { path: '/alerts', title: 'Thresholds & alerts', group: 'Energy', element: <AlertsPage /> },
  { path: '/analytics', title: 'Benchmark analytics', group: 'Energy', element: <AnalyticsPage /> },
  { path: '/efficiency-reports', title: 'Efficiency reports', group: 'Energy', element: <EfficiencyReportPage /> },
  { path: '/ai-insights', title: 'AI forecasting', group: 'Energy', element: <AIInsightsPage /> },
];
