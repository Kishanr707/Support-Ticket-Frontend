import {
  HealthResponse,
  PredictResponse,
  Priority,
  Role,
  Ticket,
  TokenResponse,
  User,
  UserDirectory,
} from '../types/ticket';
import { apiRequest } from './client';

export const api = {
  health(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/health', { auth: false });
  },

  register(payload: { name: string; email: string; password: string }): Promise<User> {
    // Never send role at registration; backend always assigns 'user'.
    return apiRequest<User>('/auth/register', {
      method: 'POST',
      auth: false,
      body: {
        name: payload.name,
        email: payload.email,
        password: payload.password,
      },
    });
  },

  login(email: string, password: string): Promise<TokenResponse> {
    const body = new URLSearchParams({
      username: email,
      password,
    });
    return apiRequest<TokenResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
  },

  me(): Promise<User> {
    return apiRequest<User>('/auth/me');
  },

  predict(ticketText: string, idempotencyKey: string): Promise<PredictResponse> {
    return apiRequest<PredictResponse>('/predict', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: {
        ticket_text: ticketText,
      },
    });
  },

  getMyTickets(): Promise<Ticket[]> {
    return apiRequest<Ticket[]>('/tickets/mine');
  },

  getAllTickets(): Promise<Ticket[]> {
    return apiRequest<Ticket[]>('/tickets');
  },

  getReviewQueue(): Promise<Ticket[]> {
    return apiRequest<Ticket[]>('/tickets/review');
  },

  getAssignedTickets(): Promise<Ticket[]> {
    return apiRequest<Ticket[]>('/tickets/assigned');
  },

  correctTicket(
    ticketId: number,
    confirmedPriority: Priority,
    version: number
  ): Promise<Ticket> {
    // Never send corrected_by; server records the authenticated caller's email.
    return apiRequest<Ticket>(`/tickets/${ticketId}/correct`, {
      method: 'POST',
      body: {
        confirmed_priority: confirmedPriority,
        version,
      },
    });
  },

  getDirectory(): Promise<UserDirectory> {
    return apiRequest<UserDirectory>('/users/directory');
  },

  updateUserRole(userId: number, role: Role): Promise<User> {
    return apiRequest<User>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    });
  },

  assignTicket(
    ticketId: number,
    agentId: number | null,
    version: number
  ): Promise<Ticket> {
    return apiRequest<Ticket>(`/tickets/${ticketId}/assign`, {
      method: 'PATCH',
      body: {
        agent_id: agentId,
        version,
      },
    });
  },

  deleteTicket(ticketId: number, version: number): Promise<void> {
    const params = new URLSearchParams({ version: String(version) });
    return apiRequest<void>(`/tickets/${ticketId}?${params.toString()}`, {
      method: 'DELETE',
    });
  },
};
