// Lỗi có kèm mã HTTP. Service ném lỗi này, middleware lỗi trong app.js trả nó về cho client.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
