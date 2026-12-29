import { legalStatusSchema } from '@medsight/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { apiFetch } from '@/auth/session';

const KEY = 'medsight.legal.accepted';
let memoryAccepted = false;

export function peekLegalAccepted(): boolean {
  return memoryAccepted;
}

export async function readLegalAccepted(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return memoryAccepted;
  }
  const stored = (await AsyncStorage.getItem(KEY)) === '1';
  memoryAccepted = stored;
  return stored;
}

export async function readServerLegalAccepted(): Promise<boolean> {
  try {
    const response = await apiFetch('/legal');
    if (!response.ok) return false;
    const parsed = legalStatusSchema.safeParse(await response.json());
    return parsed.success && parsed.data.accepted;
  } catch {
    return false;
  }
}

export async function writeLegalAccepted(accepted: boolean): Promise<void> {
  memoryAccepted = accepted;
  if (Platform.OS === 'web') {
    return;
  }
  if (accepted) {
    await AsyncStorage.setItem(KEY, '1');
    return;
  }
  await AsyncStorage.removeItem(KEY);
}
