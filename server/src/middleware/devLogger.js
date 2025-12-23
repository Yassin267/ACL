export function devLogger() {
  return (req, _res, next) => {
    try {
      const safeBody = typeof req.body === 'object' ? JSON.parse(JSON.stringify(req.body)) : req.body;
      const safeQuery = typeof req.query === 'object' ? JSON.parse(JSON.stringify(req.query)) : req.query;
      const u = req.user ? { id: req.user.id, role: req.user.role, email: req.user.email } : null;
      console.log('🧪 DEV', { method: req.method, url: req.originalUrl, query: safeQuery, body: safeBody, user: u });
    } catch {}
    next();
  };
}
