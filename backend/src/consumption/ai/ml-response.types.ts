export type MlScopeType =
  | 'METER'
  | 'BUILDING'
  | 'DEPARTMENT'
  | 'ORGANIZATION';

export type MlFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type MlStatus = 'COMPLETED' | 'INSUFFICIENT_DATA';

export type MlAnomalySeverity = 'LOW' | 'MEDIUM' | 'HIGH';

export interface MlForecastPrediction {
  timestamp: string;
  predicted_consumption: number;
  lower_bound: number;
  upper_bound: number;
}

export interface MlForecastMetrics {
  mae: number | null;
  rmse: number | null;
  mape: number | null;
}

export interface MlForecastResponse {
  status: MlStatus;
  organization_id: string;
  scope_type: MlScopeType;
  scope_id: string;
  unit: string;
  frequency: MlFrequency;
  model_name: string | null;
  generated_at: string;
  predictions: MlForecastPrediction[];
  metrics: MlForecastMetrics | null;
  message: string | null;
}

export interface MlDetectedAnomaly {
  timestamp: string;
  actual_consumption: number;
  expected_consumption: number;
  anomaly_score: number;
  severity: MlAnomalySeverity;
  explanation: string;
}

export interface MlAnomalyResponse {
  status: MlStatus;
  organization_id: string;
  scope_type: MlScopeType;
  scope_id: string;
  unit: string;
  generated_at: string;
  anomalies: MlDetectedAnomaly[];
  message: string | null;
}
