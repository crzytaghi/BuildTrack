export const getApiBase = () => {
  const rawBase = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
  return rawBase.endsWith('/api/v1') ? rawBase : `${rawBase}/api/v1`;
};

export type ApiResult<T> = { data?: T; error?: string; body?: Record<string, unknown> };

/** Sends an authenticated JSON request and unwraps `{ data }`, returning `{ error }` instead of throwing on API errors. */
export const apiRequest = async <T>(token: string, method: string, path: string, payload?: unknown): Promise<ApiResult<T>> => {
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    });
    if (res.status === 204) return {};
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { error: (body.error as string) ?? 'Something went wrong', body };
    return { data: body.data as T, body };
  } catch {
    return { error: 'Could not reach the server. Check your connection and try again.' };
  }
};
