export function notFound(_req, res, _next) {
  res.status(404).json({ message: 'Route not found' });
}

export function errorHandler(err, _req, res, _next) {
  console.error('⚠️', err.message);
  res.status(400).json({ message: err.message || 'Error' });
}
