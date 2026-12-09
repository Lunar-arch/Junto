import { authHeaders, type HostConfig } from './host';

export type SessionRow = {
  session_id?: string;
  id?: string;
  title?: string | null;
  created_at?: number;
  updated_at?: number;
  message_count?: number;
  profile?: string;
  [key: string]: unknown;
};

export type SessionPage = {
  sessions: SessionRow[];
  total: number;
  limit: number;
  offset: number;
};

export async function listSessions(
  host: HostConfig,
  options: { limit?: number; offset?: number; profile?: string } = {}
): Promise<SessionPage> {
  const params: Record<string, string> = {
    limit: String(options.limit ?? 20),
    offset: String(options.offset ?? 0),
    order: 'recent',
  };
  const profile = options.profile ?? host.profile;
  if (profile) params.profile = profile;
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  const response = await fetch(`${host.baseURL}/api/sessions?${query}`, {
    headers: authHeaders(host),
  });
  if (!response.ok) throw new Error(`sessions ${response.status}`);
  const body = (await response.json()) as Partial<SessionPage>;
  return {
    sessions: body.sessions ?? [],
    total: body.total ?? 0,
    limit: body.limit ?? (options.limit ?? 20),
    offset: body.offset ?? (options.offset ?? 0),
  };
}

export async function getSessionMessages(
  host: HostConfig,
  sessionID: string,
  profile?: string
): Promise<unknown[]> {
  const effectiveProfile = profile ?? host.profile;
  const query = effectiveProfile ? `profile=${encodeURIComponent(effectiveProfile)}` : '';

  const response = await fetch(
    `${host.baseURL}/api/sessions/${encodeURIComponent(sessionID)}/messages?${query}`,
    { headers: authHeaders(host) }
  );
  if (!response.ok) throw new Error(`messages ${response.status}`);
  const body = (await response.json()) as { messages?: unknown[] } | unknown[];
  return Array.isArray(body) ? body : (body.messages ?? []);
}

export function sessionIdentifier(row: SessionRow): string | null {
  const value = row.session_id ?? row.id;
  return typeof value === 'string' && value.length > 0 ? value : null;
}
