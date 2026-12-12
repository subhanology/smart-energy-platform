import { jsx as _jsx } from "react/jsx-runtime";
import { DashboardPage } from './../features/dashboard/DashboardPage.jsx';
import { ForgotPasswordPage } from './../features/auth/ForgotPasswordPage.jsx';
import { LoginPage } from './../features/auth/LoginPage.jsx';
import { RegisterPage } from './../features/auth/RegisterPage.jsx';
import { ResetPasswordPage } from './../features/auth/ResetPasswordPage.jsx';
import { MetersPage } from './../features/meters/MetersPage.jsx';
import { OrganizationPage } from './../features/organization/OrganizationPage.jsx';
import { ReadingsPage } from './../features/readings/ReadingsPage.jsx';
import { ConsumptionPage } from './../features/consumption/ConsumptionPage.jsx';
import { BillingPage } from './../features/billing/BillingPage.jsx';
import { BuildingsPage } from './../features/structure/BuildingsPage.jsx';
import { DepartmentsPage } from './../features/structure/DepartmentsPage.jsx';
import { UsersPage } from './../features/users/UsersPage.jsx';
import { BudgetsPage } from './../features/budgets/BudgetsPage.jsx';
import { AlertsPage } from './../features/alerts/AlertsPage.jsx';
import { AnalyticsPage } from './../features/analytics/AnalyticsPage.jsx';
import { EfficiencyReportPage } from './../features/efficiency/EfficiencyReportPage.jsx';
import { AiInsightsPage } from './../features/ai-insights/AiInsightsPage.jsx';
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
    { path: '/ai-insights', title: 'AI insights', group: 'Insights', element: _jsx(AiInsightsPage, {}) },
    { path: '/billing', title: 'Utility billing', group: 'Finance', element: _jsx(BillingPage, {}) },
    { path: '/budgets', title: 'Department budgets', group: 'Finance', element: _jsx(BudgetsPage, {}) },
    { path: '/alerts', title: 'Thresholds & alerts', group: 'Insights', element: _jsx(AlertsPage, {}) },
    { path: '/analytics', title: 'Benchmark analytics', group: 'Insights', element: _jsx(AnalyticsPage, {}) },
    { path: '/efficiency-reports', title: 'Efficiency reports', group: 'Insights', element: _jsx(EfficiencyReportPage, {}) },
];
