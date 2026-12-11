/** Fout met een begrijpelijke Nederlandse melding die veilig aan de gebruiker getoond kan worden. */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const unauthorized = () =>
  new AppError(401, "unauthorized", "Je sessie is verlopen. Log opnieuw in om verder te gaan.");
export const forbidden = (msg = "Je hebt hier geen toegang toe.") => new AppError(403, "forbidden", msg);
export const notFound = (msg = "Dit bestaat niet (meer) of je hebt er geen toegang toe.") =>
  new AppError(404, "not_found", msg);
export const badRequest = (msg: string, fields?: Record<string, string>) =>
  new AppError(400, "bad_request", msg, fields);
export const conflict = (code: string, msg: string) => new AppError(409, code, msg);
