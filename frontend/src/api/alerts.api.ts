import { request } from '../lib/http';

export type AlertTargetType = 'METER'|'BUILDING'|'DEPARTMENT';
export type AlertPeriod = 'DAILY'|'WEEKLY'|'MONTHLY';
export type AlertSeverity = 'INFO'|'WARNING'|'CRITICAL';
export type AlertStatus = 'OPEN'|'ACKNOWLEDGED'|'INVESTIGATING'|'RESOLVED';
export interface AlertRuleInput {
  name: string; targetType: AlertTargetType; meterId?: string; buildingId?: string; departmentId?: string;
  period: AlertPeriod; threshold: number; severity: AlertSeverity; cooldownMinutes: number;
}
export interface AlertRule extends AlertRuleInput { id: string; enabled: boolean; createdAt: string; }
export interface AlertItem {
  id: string; type: string; severity: AlertSeverity; status: AlertStatus; title: string; description: string;
  entityType: AlertTargetType; entityId: string; observedValue: string | null; thresholdValue: string | null;
  createdAt: string; resolvedAt: string | null; assignedTo?: { id: string; fullName: string } | null;
}
export interface NotificationItem { id: string; title: string; message: string; readAt: string | null; createdAt: string; }
export const alertsApi = {
  rules: () => request<AlertRule[]>('/alerts/rules'),
  createRule: (input: AlertRuleInput) => request<AlertRule>('/alerts/rules', { method: 'POST', body: input }),
  updateRule: (id: string, input: Partial<AlertRuleInput> & { enabled?: boolean }) => request<AlertRule>(`/alerts/rules/${id}`, { method: 'PATCH', body: input }),
  list: (status?: string) => request<AlertItem[]>('/alerts', { query: { status } }),
  evaluate: () => request<{ evaluatedRules: number; evaluatedBudgets: number; generatedAlerts: number }>('/alerts/evaluate', { method: 'POST' }),
  update: (id: string, input: { status?: AlertStatus; assignedToId?: string | null; note?: string }) => request<AlertItem>(`/alerts/${id}`, { method: 'PATCH', body: input }),
  notifications: () => request<NotificationItem[]>('/notifications'),
  markRead: (id: string) => request<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),
};
