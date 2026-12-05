import { jsx as _jsx } from "react/jsx-runtime";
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
export const publicRoutes = [
    { path: '/login', title: 'Sign in', element: _jsx(LoginPage, {}) },
    { path: '/register', title: 'Create workspace', element: _jsx(RegisterPage, {}) },
    { path: '/forgot-password', title: 'Reset password', element: _jsx(ForgotPasswordPage, {}) },
    { path: '/reset-password', title: 'Choose a new password', element: _jsx(ResetPasswordPage, {}) },
];
/** Adding a module screen = adding one line here. */
export const privateRoutes = [
    { path: '/', title: 'Dashboard', group: 'Overview', element: _jsx(DashboardPage, {}) },
    { path: '/organization', title: 'Organization', group: 'Organization', element: _jsx(OrganizationPage, {}) },
    { path: '/buildings', title: 'Buildings', group: 'Organization', element: _jsx(BuildingsPage, {}) },
    { path: '/departments', title: 'Departments', group: 'Organization', element: _jsx(DepartmentsPage, {}) },
    { path: '/users', title: 'Users', group: 'Organization', permission: 'users.manage', element: _jsx(UsersPage, {}) },
    { path: '/meters', title: 'Meters', group: 'Energy', element: _jsx(MetersPage, {}) },
    { path: '/readings', title: 'Readings', group: 'Energy', element: _jsx(ReadingsPage, {}) },
    { path: '/consumption', title: 'Energy monitoring', group: 'Energy', element: _jsx(ConsumptionPage, {}) },
    { path: '/billing', title: 'Utility billing', group: 'Energy', element: _jsx(BillingPage, {}) },
    { path: '/budgets', title: 'Department budgets', group: 'Finance', element: _jsx(BudgetsPage, {}) },
    { path: '/alerts', title: 'Thresholds & alerts', group: 'Energy', element: _jsx(AlertsPage, {}) },
    { path: '/analytics', title: 'Benchmark analytics', group: 'Energy', element: _jsx(AnalyticsPage, {}) },
    { path: '/efficiency-reports', title: 'Efficiency reports', group: 'Energy', element: _jsx(EfficiencyReportPage, {}) },
];
