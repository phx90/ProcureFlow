import { Page } from './types';
export const normalizePagination = (page = 1, limit = 20): { page: number; limit: number; skip: number } => {
  const normalizedPage = Math.max(1, page);
  const normalizedLimit = Math.min(100, Math.max(1, limit));
  return { page: normalizedPage, limit: normalizedLimit, skip: (normalizedPage - 1) * normalizedLimit };
};
export const createPage = <T>(data: T[], total: number, page: number, limit: number): Page<T> => ({
  data,
  meta: { page, limit, total, pages: Math.ceil(total / limit) },
});
