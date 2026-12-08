export type HostConfig = {
  baseURL: string;
  token?: string;
  profile?: string;
};

export function normalizeHostURL(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function websocketURL(baseURL: string): string {
  return baseURL.replace(/^http/i, 'ws');
}

export function authHeaders(host: HostConfig): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (host.token) headers.Authorization = `Bearer ${host.token}`;
  return headers;
}
