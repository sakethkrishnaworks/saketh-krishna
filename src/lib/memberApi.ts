'use client';
import { authedFetch } from './api';

export async function memberRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await authedFetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Your dashboard is temporarily unavailable. Please retry.');
  return data;
}
