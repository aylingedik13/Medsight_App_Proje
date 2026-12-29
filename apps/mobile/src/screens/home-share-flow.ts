import { t, type Locale } from '@medsight/shared';

import { apiFetch } from '@/auth/session';
import { pickAndPrepare } from '@/upload/pick-and-prepare';

export type HomeShareMediaResult =
  | { status: 'uploaded'; uploadId: string }
  | { status: 'denied' | 'failed' | 'cancelled' | 'publish-failed' };

export async function shareHomeMedia(capture: boolean): Promise<HomeShareMediaResult> {
  try {
    const next = await pickAndPrepare(capture);
    if (next === 'denied') {
      return { status: 'denied' };
    }
    if (next === 'failed') {
      return { status: 'failed' };
    }
    if (!next) {
      return { status: 'cancelled' };
    }
    const uploaded = await apiFetch('/uploads', {
      method: 'POST',
      body: JSON.stringify({
        schema_version: 1,
        filename: next.filename,
        mime: next.mime,
        contentBase64: next.contentBase64,
      }),
    });
    if (!uploaded.ok) {
      return { status: 'publish-failed' };
    }
    const payload = (await uploaded.json()) as { uploadId?: string };
    if (!payload.uploadId) {
      return { status: 'publish-failed' };
    }
    return { status: 'uploaded', uploadId: payload.uploadId };
  } catch {
    return { status: 'publish-failed' };
  }
}

export async function addHomeStory(locale: Locale): Promise<boolean> {
  const response = await apiFetch('/feed/stories', {
    method: 'POST',
    body: JSON.stringify({ schema_version: 1, text: t(locale, 'feedStoryAdd') }),
  });
  return response.ok;
}
