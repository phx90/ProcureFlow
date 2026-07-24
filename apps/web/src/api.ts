const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'USER';
}
export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}
export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  unit: string;
  currentStock: string;
  minimumStock: string;
  unitCost: string;
}
export interface PurchaseRequest {
  id: string;
  code: string;
  title: string;
  justification: string;
  department: string;
  status: string;
  totalAmount: string;
  requester: Pick<User, 'id' | 'name' | 'email'>;
  approver?: Pick<User, 'id' | 'name' | 'email'>;
  items: { id: string; quantity: string; unitPrice: string; product: Product }[];
  audit?: AuditLog[];
  createdAt: string;
}
export interface Supplier {
  id: string;
  name: string;
  taxId: string;
  email?: string;
  phone?: string;
  contactName?: string;
  products: { product: Product }[];
}
export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  actor: Pick<User, 'id' | 'name'>;
  metadata?: { reason?: string };
  createdAt: string;
}

let accessToken: string | null = sessionStorage.getItem('accessToken');
let refreshToken: string | null = localStorage.getItem('refreshToken');
let refreshPromise: Promise<boolean> | null = null;

export function setTokens(access: string | null, refresh: string | null): void {
  accessToken = access;
  refreshToken = refresh;
  if (access) sessionStorage.setItem('accessToken', access);
  if (!access) sessionStorage.removeItem('accessToken');
  if (refresh) localStorage.setItem('refreshToken', refresh);
  if (!refresh) localStorage.removeItem('refreshToken');
}

async function renew(): Promise<boolean> {
  if (!refreshToken) return false;
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok) {
    setTokens(null, null);
    return false;
  }
  const body = (await response.json()) as { accessToken: string; refreshToken: string };
  setTokens(body.accessToken, body.refreshToken);
  return true;
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && retry && refreshToken) {
    refreshPromise ??= renew().finally(() => (refreshPromise = null));
    if (await refreshPromise) return api<T>(path, options, false);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
      error?: string | { message?: string[] };
    } | null;
    const nested = typeof body?.error === 'object' ? body.error.message?.join(', ') : undefined;
    throw new Error(
      body?.message ?? nested ?? (typeof body?.error === 'string' ? body.error : 'Request failed'),
    );
  }
  return response.json() as Promise<T>;
}

export function currentRefreshToken(): string | null {
  return refreshToken;
}
