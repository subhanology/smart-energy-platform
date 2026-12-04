import { request } from '../lib/http';

export type BudgetAllocationMethod = 'PER_UNIT_TARIFF' | 'ALLOCATED_INVOICE';
export interface DepartmentBudget {
  id: string; departmentId: string; name: string; periodStart: string; periodEnd: string;
  amount: number; currency: string; allocationMethod: BudgetAllocationMethod; tariffRate: number | null;
  warningThreshold: number; version: number; department: { id: string; name: string; code: string; building: { id: string; name: string } | null };
  actualExpenditure: number; utilization: number; remainingBalance: number; variance: number;
  status: 'WITHIN_BUDGET' | 'APPROACHING' | 'EXCEEDED'; sourceCount: number;
}
export interface BudgetInput {
  departmentId: string; name: string; periodStart: string; periodEnd: string; amount: number;
  currency: string; allocationMethod: BudgetAllocationMethod; tariffRate?: number; warningThreshold?: number;
}
export interface BudgetRevision {
  id: string; version: number; name: string; amount: string; currency: string; changeReason: string; changedAt: string;
}
export const budgetsApi = {
  list: (signal?: AbortSignal) => request<DepartmentBudget[]>('/budgets', { signal }),
  create: (input: BudgetInput) => request<DepartmentBudget>('/budgets', { method: 'POST', body: input }),
  update: (id: string, input: Partial<BudgetInput> & { changeReason: string }) => request<DepartmentBudget>(`/budgets/${id}`, { method: 'PATCH', body: input }),
  revisions: (id: string, signal?: AbortSignal) => request<BudgetRevision[]>(`/budgets/${id}/revisions`, { signal }),
};
