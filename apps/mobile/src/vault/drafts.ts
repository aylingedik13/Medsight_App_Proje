import { getNotesVault } from '@/vault/runtime';

export async function keepDraft(kind: 'note' | 'comment' | 'listing' | 'message', body: string): Promise<void> {
  const text = body.trim();
  if (!text) return;
  const vault = await getNotesVault();
  await vault.saveDraft(text, kind);
}

export async function latestDraft(kind: 'note' | 'comment' | 'listing' | 'message'): Promise<string> {
  const vault = await getNotesVault();
  const drafts = await vault.listDrafts();
  return drafts.find((item) => item.kind === kind)?.body ?? '';
}
