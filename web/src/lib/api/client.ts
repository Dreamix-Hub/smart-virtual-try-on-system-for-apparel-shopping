import { env } from "@/lib/env";

/**
 * Response envelope used by the FastAPI backend
 * (see backend/common/responses.py).
 */
type SuccessEnvelope<T> = { status: true; data: T };
type ErrorEnvelope = { status: false; error: { code: string; message: string } };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly httpStatus: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Calls the backend and unwraps its `{ status, data }` envelope.
 * Throws `ApiError` for error envelopes, non-JSON replies and network failures.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, init);
  } catch {
    throw new ApiError("Could not reach the server.", "NETWORK_ERROR", 0);
  }

  let body: SuccessEnvelope<T> | ErrorEnvelope;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "The server sent an unexpected response.",
      "INVALID_RESPONSE",
      response.status,
    );
  }

  if (!response.ok || body.status === false) {
    const error = body.status === false ? body.error : undefined;
    throw new ApiError(
      error?.message ?? `Request failed (${response.status}).`,
      error?.code ?? "HTTP_ERROR",
      response.status,
    );
  }

  return body.data;
}
