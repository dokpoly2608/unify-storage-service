/** Typed HTTP error — thrown anywhere; the error middleware converts it to the envelope. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "HttpError";
  }
  static badRequest(msg = "Bad Request") { return new HttpError(400, msg); }
  static unauthorized(msg = "Unauthorized") { return new HttpError(401, msg); }
  static forbidden(msg = "Forbidden") { return new HttpError(403, msg); }
  static notFound(msg = "Not Found") { return new HttpError(404, msg); }
  static conflict(msg = "Conflict") { return new HttpError(409, msg); }
  static payloadTooLarge(msg = "Payload Too Large") { return new HttpError(413, msg); }
  static internal(msg = "Internal Server Error") { return new HttpError(500, msg); }
}
