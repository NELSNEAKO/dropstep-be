export class HttpError extends Error {
  constructor(status, message, fields, extra) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.extra = extra;
    this.expose = true;
  }
}

export function badRequest(message, fields) {
  return new HttpError(400, message, fields);
}
