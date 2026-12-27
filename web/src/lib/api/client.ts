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
 * Calls the backend from the browser through the same-origin /api proxy and
 * unwraps its `{ status, data }` envelope. The session cookie travels with it.
 * Throws `ApiError` for error envelopes, non-JSON replies and network failures.
 * Resolves to `undefined` for 204 No Content.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        Accept: "application/json",
        // JSON bodies are sent as strings; FormData sets its own multipart boundary.
        ...(typeof init?.body === "string" ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      "Could not reach SENEXA. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  if (response.status === 204) return undefined as T;

  let body: SuccessEnvelope<T> | ErrorEnvelope;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "Something went wrong on our side. Please try again.",
      "INVALID_RESPONSE",
      response.status,
    );
  }

  if (!response.ok || body.status === false) {
    const error = "error" in body ? body.error : undefined;
    throw new ApiError(
      error?.message ?? "Something went wrong. Please try again.",
      error?.code ?? (response.status === 422 ? "VALIDATION_ERROR" : "HTTP_ERROR"),
      response.status,
    );
  }

  return body.data;
}
