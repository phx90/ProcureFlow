export type Role = 'ADMIN' | 'MANAGER' | 'USER';
export type RequestStatus =
  'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'ORDERED' | 'RECEIVED' | 'CANCELLED';
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}
export interface PageQuery {
  page?: number;
  limit?: number;
  search?: string;
}
export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}
