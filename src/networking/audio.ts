import { File, Paths } from 'expo-file-system';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';

import { authHeaders, type HostConfig } from '@/networking/host';

type TranscribeReply = {
  ok?: boolean;
  transcript?: string;
  detail?: string;
};

function mimeFor(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.caf')) return 'audio/x-caf';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  return 'audio/m4a';
}

export async function transcribeAudio(host: HostConfig, uri: string): Promise<string> {
  const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
  const mime = mimeFor(uri);
  const profile = host.profile ?? '';
  const query = profile ? `?profile=${encodeURIComponent(profile)}` : '';
  const response = await fetch(`${host.baseURL}/api/audio/transcribe${query}`, {
    method: 'POST',
    headers: { ...authHeaders(host), 'Content-Type': 'application/json' },
    body: JSON.stringify({ data_url: `data:${mime};base64,${base64}`, mime_type: mime }),
  });
  const reply = (await response.json().catch(() => ({}))) as TranscribeReply;
  if (!response.ok || reply.ok === false) {
    throw new Error(reply.detail?.trim() || `Transcription failed (${response.status})`);
  }
  const transcript = reply.transcript?.trim();
  if (!transcript) throw new Error('Empty transcript');
  return transcript;
}

export async function synthesizeSpeech(host: HostConfig, text: string): Promise<string> {
  const profile = host.profile ?? '';
  const query = profile ? `?profile=${encodeURIComponent(profile)}` : '';
  const response = await fetch(`${host.baseURL}/api/audio/speak${query}`, {
    method: 'POST',
    headers: { ...authHeaders(host), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(detail.trim() || `Speech failed (${response.status})`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  const file = new File(Paths.cache, `junto-speech-${Date.now()}.wav`);
  file.write(bytes);
  return file.uri;
}
