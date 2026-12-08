#!/usr/bin/env node
import http from 'node:http';

const port = Number(process.env.MOCK_HOST_PORT ?? 9199);

const sessions = [
  {
    session_id: 'stub-design-review',
    title: 'Design review',
    profile: 'default',
    message_count: 4,
    created_at: Date.now() / 1000 - 3600,
    updated_at: Date.now() / 1000 - 120,
    archived: false,
    pinned: false,
  },
  {
    session_id: 'stub-voice-notes',
    title: 'Voice mode notes',
    profile: 'default',
    message_count: 2,
    created_at: Date.now() / 1000 - 7200,
    updated_at: Date.now() / 1000 - 3600,
    archived: false,
    pinned: false,
  },
];

const messagesBySession = {
  'stub-design-review': [
    { message_id: 'm1', role: 'user', content: 'Can you sketch the new session header?' },
    {
      message_id: 'm2',
      role: 'assistant',
      content: 'Here is a first pass: a fixed band with the dot, the search pill, and a gradient scrim so rows ghost underneath.',
    },
    { message_id: 'm3', role: 'user', content: 'Make the dot a bit smaller and move it left.' },
    { message_id: 'm4', role: 'assistant', content: 'Done. The dot now sits at 56 points with 24 points of leading padding.' },
  ],
  'stub-voice-notes': [
    { message_id: 'v1', role: 'user', content: 'Draft a short update about the voice route work.' },
    {
      message_id: 'v2',
      role: 'assistant',
      content: 'Voice mode now defaults to on-device, with a server route that streams transcription and falls back to uploads.',
    },
  ],
};

function json(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  });
  response.end(payload);
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  console.log(`${request.method} ${url.pathname}${url.search}`);

  if (url.pathname === '/api/health') {
    return json(response, 200, { ok: true });
  }

  if (url.pathname === '/api/sessions' && request.method === 'GET') {
    return json(response, 200, {
      sessions,
      total: sessions.length,
      limit: Number(url.searchParams.get('limit') ?? sessions.length),
      offset: Number(url.searchParams.get('offset') ?? 0),
    });
  }

  const messagesMatch = url.pathname.match(/^\/api\/sessions\/([^/]+)\/messages$/);
  if (messagesMatch) {
    const id = decodeURIComponent(messagesMatch[1]);
    return json(response, 200, { messages: messagesBySession[id] ?? [] });
  }

  if (url.pathname === '/api/profiles/active') {
    return json(response, 200, { profile: 'default' });
  }

  if (url.pathname === '/api/webapp/socket-ticket' && request.method === 'POST') {
    return json(response, 200, { ticket: 'stub-ticket' });
  }

  return json(response, 404, { detail: 'not found' });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`mock hermes host listening on http://127.0.0.1:${port}`);
});
