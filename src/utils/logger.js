export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const pathOnly = req.originalUrl.split('?')[0];
    console.log(`${req.method} ${pathOnly} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
}
