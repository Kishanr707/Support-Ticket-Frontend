export type Role = 'user' | 'agent' | 'admin';

export type Priority = 'Blocker' | 'Highest' | 'High' | 'Medium' | 'Low';

export const PRIORITIES: readonly Priority[] = [
  'Blocker',
  'Highest',
  'High',
  'Medium',
  'Low',
] as const;

export const ROLES: readonly Role[] = ['user', 'agent', 'admin'] as const;

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface DirectoryEntry {
  id: number;
  name: string;
  role: Role;
  email: string | null;
}

export interface UserDirectory {
  admins: DirectoryEntry[];
  agents: DirectoryEntry[];
  users: DirectoryEntry[];
}

export interface Ticket {
  id: number;
  ticket_text: string;
  user_id: number | null;
  assigned_to: number | null;
  version: number;
  predicted_priority: Priority;
  confidence: number;
  needs_human_review: boolean;
  confirmed_priority: Priority | null;
  corrected_by: string | null;
  created_at: string;
  corrected_at: string | null;
}

export interface PredictResponse {
  priority: Priority;
  confidence: number;
  needs_human_review: boolean;
  ticket_id: number;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface HealthResponse {
  status: string;
}
