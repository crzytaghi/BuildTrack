import { getApiBase } from './api';
import type { Category } from '../types/projects';

export type ApiResult<T> = { data?: T; error?: string; body?: Record<string, unknown> };

const request = async <T>(token: string, method: string, path: string, payload?: unknown): Promise<ApiResult<T>> => {
  const res = await fetch(`${getApiBase()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  if (res.status === 204) return {};
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) return { error: (body.error as string) ?? 'Something went wrong', body };
  return { data: body.data as T, body };
};

export const createCategory = (token: string, payload: { name: string; parentId?: string; keywords?: string[] }) =>
  request<Category>(token, 'POST', '/categories', payload);

export const updateCategory = (token: string, id: string, payload: { name?: string; parentId?: string | null; keywords?: string[] }) =>
  request<Category>(token, 'PATCH', `/categories/${id}`, payload);

export const deleteCategory = (token: string, id: string) => request<never>(token, 'DELETE', `/categories/${id}`);

export const applyCategoryTemplate = (token: string) => request<Category[]>(token, 'POST', '/categories/apply-template', {});

export const createSubcategory = async (token: string, name: string, parentId: string) =>
  (await createCategory(token, { name, parentId })).data ?? null;
