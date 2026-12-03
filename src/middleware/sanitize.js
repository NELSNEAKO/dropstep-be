function strip(value) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach(strip);
    return;
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete value[key];
      continue;
    }
    strip(value[key]);
  }
}

export function sanitizeInput(req, _res, next) {
  strip(req.body);
  strip(req.params);
  strip(req.query);
  next();
}
