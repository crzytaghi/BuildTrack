import { apiRequest as request } from './api';
import type { Category } from '../types/projects';

export const createCategory = (token: string, payload: { name: string; parentId?: string; keywords?: string[] }) =>
  request<Category>(token, 'POST', '/categories', payload);

export const updateCategory = (token: string, id: string, payload: { name?: string; parentId?: string | null; keywords?: string[] }) =>
  request<Category>(token, 'PATCH', `/categories/${id}`, payload);

export const deleteCategory = (token: string, id: string) => request<never>(token, 'DELETE', `/categories/${id}`);

export const applyCategoryTemplate = (token: string) => request<Category[]>(token, 'POST', '/categories/apply-template', {});

export const createSubcategory = async (token: string, name: string, parentId: string) =>
  (await createCategory(token, { name, parentId })).data ?? null;
