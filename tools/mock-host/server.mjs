#!/usr/bin/env node
import http from 'node:http';

const port = Number(process.env.MOCK_HOST_PORT ?? 9199);
const now = Date.now() / 1000;

const sessions = [
  ['stub-design-review', 'Design review', 4, 120],
  ['stub-long-chat', 'Long thread', 22, 900],
  ['stub-voice-notes', 'Voice mode notes', 2, 3600],
  ['stub-kanban', 'Kanban sweep', 6, 5400],
  ['stub-cron', 'Cron audit', 3, 7200],
  ['stub-models', 'Model routing', 8, 8800],
  ['stub-french', 'French oral prep', 5, 10400],
  ['stub-physics', 'Physics lab writeup', 7, 12600],
  ['stub-essay', 'College essay notes', 4, 14800],
  ['stub-drive', 'Drive uploads', 2, 17000],
  ['stub-tunnel', 'Tunnel check', 3, 19200],
  ['stub-widgets', 'Widget preview', 5, 21400],
].map(([session_id, title, message_count, age], index) => ({
  session_id,
  title,
  profile: 'default',
  workspace: ['junto', 'hermes', 'archimedes'][index % 3],
  message_count,
  created_at: now - age - 600,
  updated_at: now - age,
  archived: false,
  pinned: index === 0,
  unread: index === 1,
}));

const longThread = [
  ['user', 'I want the session list header to feel like it belongs to the dot.'],
  ['assistant', 'Then the dot should sit in the band itself, at the same baseline as the search pill, and the band should pin once the list scrolls a little.'],
  ['user', 'Make it fixed, not sticky.'],
  ['assistant', 'Fixed it is: one band above the list, a gradient scrim under it, and rows ghost through the fade.'],
  ['user', 'Now the dot is too far down.'],
  ['assistant', 'Trimmed the top padding to two points so its top edge sits at the notch.'],
  ['user', 'Add padding below it, the transparency makes it look tighter than it is.'],
  ['assistant', 'Doubled the bottom padding to `12` points, **not six**.'],
  ['user', 'The eyes are too far apart.'],
  ['assistant', 'Eye centres moved from 0.069 to 0.052 in eye space, seventy-five percent of the original spacing.'],
  ['user', 'Can he look at my finger while I drag?'],
  ['assistant', 'Press starts a scale to 1.22, dragging maps your finger to gaze, release holds the stare for five seconds and then eases back.'],
  ['user', 'It jumps when the five seconds end.'],
  ['assistant', 'The blend now starts from the smoothed stare pose instead of the raw idle pose, so the return is continuous.'],
  ['user', 'Voice mode should fade the dot down when it opens.'],
  ['assistant', 'The chat dot scales to 0.3 and fades before the cover appears, and the voice orb scales up from 0.254 with a fade in.'],
  ['user', 'Reading in voice mode wraps lines early.'],
  ['assistant', 'Column count now comes from the measured glyph width:\n```swift\nlet columns = max(8, Int(width / glyphWidth))\n```\nNo fixed nine point four.'],
  ['user', 'Max pitch and yaw to twenty-five.'],
  ['assistant', 'Both uniforms are twenty-five degrees now.'],
  ['user', 'And on-device means both speech directions.'],
  ['assistant', 'On-device uses Apple recognition and Apple synthesis; the server route streams from the host and falls back to upload.'],
];

const shortThreads = {
  'stub-design-review': [
    ['user', 'Can you sketch the new session header?'],
    ['assistant', 'Here is a first pass: a fixed band with the dot, the search pill, and a gradient scrim so rows ghost underneath.'],
    ['user', 'Make the dot a bit smaller and move it left.'],
    ['assistant', 'Done. The dot now sits at 56 points with 24 points of leading padding.'],
  ],
  'stub-voice-notes': [
    ['user', 'Draft a short update about the voice route work.'],
    ['assistant', 'Voice mode now defaults to on-device, with a server route that streams transcription and falls back to uploads.'],
  ],
  'stub-kanban': [
    ['user', 'Sweep the kanban board for stalled cards.'],
    ['assistant', 'Three cards have not moved in a week: push relay docs, widget spacing, and the transcript cache rewrite.'],
  ],
  'stub-cron': [
    ['user', 'Which cron jobs ran overnight?'],
    ['assistant', 'The school brief, the usage report, and the tunnel keeper. All three exited cleanly.'],
  ],
  'stub-models': [
    ['user', 'Compare the model routing costs for a long chat.'],
    ['assistant', 'The flash model handles turns; the larger model only sees the summary, which keeps per-turn cost flat.'],
  ],
  'stub-french': [
    ['user', 'Quiz me on the subjunctive triggers.'],
    ['assistant', 'Translate: I want you to come. Use vouloir que and the subjunctive.'],
  ],
  'stub-physics': [
    ['user', 'Check the units in the torque calculation.'],
    ['assistant', 'Newton-metres on the left and joules on the right are dimensionally the same, so it is consistent.'],
  ],
  'stub-essay': [
    ['user', 'Tighten the opening paragraph.'],
    ['assistant', 'Cut the first sentence; the image of the workshop does the work on its own.'],
  ],
  'stub-drive': [
    ['user', 'Upload the build artifacts.'],
    ['assistant', 'Uploaded two files and shared the folder link.'],
  ],
  'stub-tunnel': [
    ['user', 'Is the tunnel keeper running?'],
    ['assistant', 'Yes, one tunnel, no login loops in the last hour.'],
  ],
  'stub-widgets': [
    ['user', 'Preview the widget spacing.'],
    ['assistant', 'Twelve point padding, eight point gap, and the label baseline matches the system widget grid.'],
  ],
};

function conversation(id) {
  const rows = id === 'stub-long-chat' ? longThread : (shortThreads[id] ?? []);
  const decorations = id === 'stub-long-chat' ? {
    1: { reasoning: 'The header should share the dot baseline, so the band needs its own height and the list has to start below it rather than under a sticky nav bar.' },
    3: { approval: {
      description: 'Build and install the app on the connected device.',
      command: 'xcodebuild -workspace Hermex.xcworkspace -scheme HermesMobile -destination generic/platform=iOS build',
      scope: 'Writes derived data under ~/Library/Developer/Xcode',
    } },
    7: { clarification: {
      question: 'Which account should I use for the release build?',
      options: ['Personal team', 'Work account', 'Let me choose each time'],
    } },
    5: { tool_calls: [
      { name: 'read_file', status: 'done' },
      { name: 'apply_patch', status: 'done' },
      { name: 'xcodebuild', status: 'failed' },
    ] },

  } : {};
  return rows.map(([role, content], index) => ({
    message_id: `${id}-${index}`,
    role,
    content,
    ...(decorations[index] ?? {}),
  }));
}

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
    return json(response, 200, { messages: conversation(id) });
  }

  if (url.pathname === '/api/profiles/active') {
    return json(response, 200, { profile: 'default' });
  }

  if (url.pathname === '/api/webapp/socket-ticket' && request.method === 'POST') {
    return json(response, 200, { ticket: 'stub-ticket' });
  }

  return json(response, 404, { detail: 'not found' });
});

server.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log(`mock hermes host listening on http://127.0.0.1:${port}`);
});
