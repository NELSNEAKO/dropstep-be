import { ZodError } from 'zod';
import { HttpError } from '../utils/errors.js';

export function zodFields(error) {
  const fields = {};
  for (const issue of error.issues) {
    const path = issue.path.filter((part) => part !== 'body' && part !== 'query' && part !== 'params');
    const key = path.join('.') || 'form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

export const validate = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse({
    body: req.body ?? {},
    query: req.query ?? {},
    params: req.params ?? {}
  });
  if (!parsed.success) {
    return next(new HttpError(400, 'Validation failed', zodFields(parsed.error)));
  }
  req.valid = parsed.data;
  next();
};

export function isZodError(err) {
  return err instanceof ZodError;
}
