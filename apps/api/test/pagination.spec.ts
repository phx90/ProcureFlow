import { createPage, normalizePagination } from '../src/common/pagination';
describe('pagination', () => {
  it('normalizes unsafe values', () => {
    expect(normalizePagination(0, 500)).toEqual({ page: 1, limit: 100, skip: 0 });
  });
  it('creates metadata', () => {
    expect(createPage(['a'], 21, 2, 10).meta).toEqual({ page: 2, limit: 10, total: 21, pages: 3 });
  });
});
