export function parsePagination(q = {}) {
  const page = Math.max(parseInt(q.page ?? "1", 10) || 1, 1);
  const limitRaw = Math.max(parseInt(q.limit ?? "20", 10) || 20, 1);
  const limit = Math.min(limitRaw, 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
