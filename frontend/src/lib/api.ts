import { store } from "@/store/store";
import { setLogout } from "@/store/AuthSlice";

// Set VITE_API_URL in frontend/.env to point at a deployed backend.
export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Turns whatever the backend sent back into one readable sentence. */
function messageFrom(data: unknown, fallback: string): string {
  if (typeof data === "string") {
    // An HTML page means a server crash, which is not something to show people.
    return data && !data.trimStart().startsWith("<") ? data : fallback;
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of ["detail", "error", "message"]) {
      if (typeof obj[key] === "string") return obj[key] as string;
    }
    // Field errors look like { amount: ["A valid number is required."] }
    const parts = Object.entries(obj).map(([field, value]) => {
      const text = Array.isArray(value) ? value.join(" ") : String(value);
      return field === "non_field_errors" ? text : `${field}: ${text}`;
    });
    if (parts.length) return parts.join(" ");
  }
  return fallback;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** false for login and sign-up, which happen before there is a token. */
  auth?: boolean;
};

/**
 * One place that talks to the backend: adds the login token, reads JSON,
 * turns errors into ApiError, and logs the person out if the token is rejected.
 */
export async function api<T>(
  path: string,
  options: RequestOptions = {},
  fallbackError = "Something went wrong. Please try again."
): Promise<T> {
  const { method = "GET", body, auth = true } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = store.getState().authSlice.token;
  if (auth && token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && auth) store.dispatch(setLogout());
    throw new ApiError(messageFrom(data, fallbackError), res.status);
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
