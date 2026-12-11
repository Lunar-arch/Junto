import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';

import { authHeaders, type HostConfig } from '@/networking/host';

type UploadReply = {
  ok?: boolean;
  path?: string;
  mime?: string;
  detail?: string;
  image?: { path?: string; mime?: string };
};

export type UploadedImage = { path: string; mime: string };

function mimeFor(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

export async function uploadImage(
  host: HostConfig,
  uri: string,
  filename: string
): Promise<UploadedImage> {
  const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
  const mime = mimeFor(uri);
  const profile = host.profile ?? '';
  const query = profile ? `?profile=${encodeURIComponent(profile)}` : '';
  const response = await fetch(`${host.baseURL}/api/chat/image-upload${query}`, {
    method: 'POST',
    headers: { ...authHeaders(host), 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, data_url: `data:${mime};base64,${base64}` }),
  });
  const reply = (await response.json().catch(() => ({}))) as UploadReply;
  const path = reply.path ?? reply.image?.path;
  if (!response.ok || reply.ok === false || !path) {
    throw new Error(reply.detail?.trim() || `Image upload failed (${response.status})`);
  }
  return { path, mime: reply.mime ?? reply.image?.mime ?? mime };
}

export function imageReference(path: string): string {
  const name = path.split(/[/\\]/).pop() ?? path;
  return `[The user attached an image: ${name}]\n[Examine it with the vision_analyze tool using image_url: ${path}]`;
}
