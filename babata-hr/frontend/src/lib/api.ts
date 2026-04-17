const API_BASE = '/api';

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.error?.message || error.message || 'Request failed');
  }

  return response.json();
}

export const api = {
  // Auth
  login: (email: string) =>
    request<{ data: { token: string; actor: { id: string; email: string; name: string; status: string } } }>('/auth/login', {
      method: 'POST',
      body: { email },
    }),

  getMe: () =>
    request<{ data: { id: string; email: string; name: string; role: string } }>('/auth/me'),

  // Actors
  getActors: (params?: { page?: number; limit?: number; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    return request<{ data: Actor[]; meta: { total: number; page: number; limit: number } }>(
      `/actors?${query}`
    );
  },

  getActor: (id: string) =>
    request<{ data: Actor }>(`/actors/${id}`),

  createActor: (data: Partial<Actor>) =>
    request<{ data: Actor }>('/actors', { method: 'POST', body: data }),

  updateActor: (id: string, data: Partial<Actor>) =>
    request<{ data: Actor }>(`/actors/${id}`, { method: 'PATCH', body: data }),

  deleteActor: (id: string) =>
    request<void>(`/actors/${id}`, { method: 'DELETE' }),

  assignActorPosition: (actorId: string, positionId: string) =>
    request<{ data: Actor }>(`/actors/${actorId}/position/${positionId}`, { method: 'POST' }),

  removeActorPosition: (actorId: string) =>
    request<{ data: Actor }>(`/actors/${actorId}/position`, { method: 'DELETE' }),

  // Positions
  getPositions: (params?: { page?: number; limit?: number; nodeId?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.nodeId) query.set('nodeId', params.nodeId);
    if (params?.status) query.set('status', params.status);
    return request<{ data: Position[]; meta: { total: number; page: number; limit: number } }>(
      `/positions?${query}`
    );
  },

  getPosition: (id: string) =>
    request<{ data: Position }>(`/positions/${id}`),

  createPosition: (data: Partial<Position>) =>
    request<{ data: Position }>('/positions', { method: 'POST', body: data }),

  updatePosition: (id: string, data: Partial<Position>) =>
    request<{ data: Position }>(`/positions/${id}`, { method: 'PATCH', body: data }),

  // Nodes
  getNodes: (params?: { page?: number; limit?: number; type?: string; parentId?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.type) query.set('type', params.type);
    if (params?.parentId) query.set('parentId', params.parentId);
    return request<{ data: Node[]; meta: { total: number; page: number; limit: number } }>(
      `/nodes?${query}`
    );
  },

  getRootNodes: () =>
    request<{ data: Node[] }>('/nodes/roots'),

  getNode: (id: string) =>
    request<{ data: Node }>(`/nodes/${id}`),

  getNodeChildren: (id: string) =>
    request<{ data: Node[] }>(`/nodes/${id}/children`),

  getNodeBudget: (id: string) =>
    request<{ data: { allocated: number; remaining: number } }>(`/nodes/${id}/budget`),

  getNodeHC: (id: string) =>
    request<{ data: { total: number; quota: number } }>(`/nodes/${id}/hc`),

  createNode: (data: Partial<Node>) =>
    request<{ data: Node }>('/nodes', { method: 'POST', body: data }),

  updateNode: (id: string, data: Partial<Node>) =>
    request<{ data: Node }>(`/nodes/${id}`, { method: 'PATCH', body: data }),

  // Intents
  getIntents: (params?: { page?: number; limit?: number; actorId?: string; status?: string; type?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.actorId) query.set('actorId', params.actorId);
    if (params?.status) query.set('status', params.status);
    if (params?.type) query.set('type', params.type);
    return request<{ data: Intent[]; meta: { total: number; page: number; limit: number } }>(
      `/intents?${query}`
    );
  },

  getIntent: (id: string) =>
    request<{ data: Intent }>(`/intents/${id}`),

  createIntent: (data: Partial<Intent>) =>
    request<{ data: Intent; policies?: PolicyResult[] }>('/intents', { method: 'POST', body: data }),

  approveIntent: (id: string) =>
    request<{ data: Intent }>(`/intents/${id}/approve`, { method: 'POST' }),

  rejectIntent: (id: string) =>
    request<{ data: Intent }>(`/intents/${id}/reject`, { method: 'POST' }),

  cancelIntent: (id: string) =>
    request<{ data: Intent }>(`/intents/${id}/cancel`, { method: 'POST' }),

  executeIntent: (id: string) =>
    request<{ data: Intent }>(`/intents/${id}/execute`, { method: 'POST' }),

  // Chat
  sendChatMessage: async (messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>) => {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}/chat/`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Chat request failed' }));
      throw new Error(error.error?.message || error.message || 'Chat request failed');
    }

    return response.body;
  },

  getChatTools: (category?: 'hr' | 'it' | 'org') => {
    const query = category ? `?category=${category}` : '';
    return request<{ data: ChatTool[] }>(`/chat/tools${query}`);
  },

  // Admin Dashboard
  getDashboardStats: () =>
    request<{
      data: {
        actors: { total: number; active: number; onboarding: number };
        positions: { total: number; vacant: number; occupied: number };
        nodes: { total: number };
        intents: { pending: number; approved: number; rejected: number; executed: number };
      };
    }>('/admin/dashboard'),

  // Admin Employees
  getEmployees: () =>
    request<{ data: Array<{ id: string; name: string; email: string; status: string; role?: string }> }>('/admin/employees'),

  // Admin Knowledge
  getDocuments: () =>
    request<{ data: Array<{ id: string; title: string; content: string; categoryId?: string; version: number; status: string; updatedAt: string }> }>('/admin/documents'),

  getCategories: () =>
    request<{ data: Array<{ id: string; name: string; icon: string }> }>('/admin/categories'),

  // Admin Organization
  getOrgData: () =>
    request<{
      data: {
        departments: Array<{ id: string; name: string; code?: string; parentId?: string; managerId?: string; sortOrder: number }>;
        positions: Array<{ id: string; name: string; code?: string; departmentId?: string }>;
        jobLevels: Array<{ id: string; name: string; code: string; track: string; level: number; salaryMin?: number; salaryMax?: number }>;
      };
    }>('/admin/org'),

  // Approvals
  getApprovals: (tab?: 'pending' | 'mine' | 'done') => {
    const query = tab ? `?tab=${tab}` : '';
    return request<{ data: Array<any> }>(`/approvals${query}`);
  },

  getApproval: (id: string) =>
    request<{ data: any }>(`/approvals/${id}`),

  createApproval: (data: { type: string; payload: any }) =>
    request<{ data: any }>('/approvals', { method: 'POST', body: data }),
};

export interface ChatTool {
  id: string;
  name: string;
  category: 'hr' | 'it' | 'org';
  description: string;
}

// Types
export interface Actor {
  id: string;
  name: string;
  email: string;
  status: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED';
  skillTags?: string[];
  currentPositionId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Position {
  id: string;
  title: string;
  nodeId: string;
  reportsToId?: string | null;
  proxyId?: string | null;
  compPackageId?: string | null;
  status: 'VACANT' | 'OCCUPIED' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

export interface Node {
  id: string;
  name: string;
  type: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM';
  parentId?: string | null;
  budgetLimit: number;
  hcQuota: number;
  managerId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Intent {
  id: string;
  type: 'ASSIGN' | 'TRANSFER' | 'TERMINATE' | 'UPDATE_COMP';
  actorId: string;
  positionId?: string | null;
  compPackageId?: string | null;
  reason?: string;
  exitType?: 'voluntary' | 'involuntary' | 'retirement';
  proxyId?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'CANCELLED';
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyResult {
  policy: string;
  passed: boolean;
  blocked: boolean;
  reason: string;
  details?: unknown;
}
