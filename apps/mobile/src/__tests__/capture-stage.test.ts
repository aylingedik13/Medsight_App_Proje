import * as FileSystem from 'expo-file-system/legacy';
import { GLView } from 'expo-gl';
import { Platform } from 'react-native';

import { captureStageImage, readSnapshotUri, StageCaptureError } from '../screens/capture-stage';

jest.mock('expo-gl', () => ({
  GLView: {
    takeSnapshotAsync: jest.fn(async () => ({
      uri: 'file:///cache/snap.jpg',
      localUri: 'file:///cache/snap.jpg',
      width: 10,
      height: 10,
    })),
  },
}));

jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(async () => 'aGVsbG8='),
  deleteAsync: jest.fn(async () => undefined),
}));

const takeSnapshotAsync = GLView.takeSnapshotAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const deleteAsync = FileSystem.deleteAsync as jest.Mock;

describe('sahne yakalama', () => {
  beforeEach(() => {
    readAsStringAsync.mockReset();
    deleteAsync.mockReset();
    takeSnapshotAsync.mockReset();
    readAsStringAsync.mockResolvedValue('aGVsbG8=');
    deleteAsync.mockResolvedValue(undefined);
    takeSnapshotAsync.mockResolvedValue({
      uri: 'file:///cache/snap.jpg',
      localUri: 'file:///cache/snap.jpg',
      width: 10,
      height: 10,
    });
  });

  it('webde canvas toDataURL kullanır', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    try {
      const image = await captureStageImage({
        domElement: { toDataURL: () => 'data:image/jpeg;base64,web' },
      });
      expect(image).toBe('data:image/jpeg;base64,web');
      expect(takeSnapshotAsync).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    }
  });

  it('telefonda dosyayı base64 okur ve siler', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    try {
      const image = await captureStageImage({
        getContext: () => ({ contextId: 1 }),
      });
      expect(image).toBe('data:image/jpeg;base64,aGVsbG8=');
      expect(readAsStringAsync).toHaveBeenCalledWith('file:///cache/snap.jpg', { encoding: 'base64' });
      expect(deleteAsync).toHaveBeenCalledWith('file:///cache/snap.jpg', { idempotent: true });
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    }
  });

  it('okuma hatasında dosyayı siler ve hatayı yükseltir', async () => {
    readAsStringAsync.mockRejectedValue(new Error("Missing 'READ' permission"));
    await expect(readSnapshotUri('file:///cache/snap.jpg')).rejects.toThrow(/READ/);
    expect(deleteAsync).toHaveBeenCalledWith('file:///cache/snap.jpg', { idempotent: true });
  });

  it('anlık görüntü zaten veri adresi ise dosya okumaz', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    takeSnapshotAsync.mockResolvedValue({
      uri: 'data:image/jpeg;base64,inline',
      localUri: '',
      width: 1,
      height: 1,
    });
    try {
      await expect(captureStageImage({ getContext: () => ({ contextId: 1 }) })).resolves.toBe(
        'data:image/jpeg;base64,inline',
      );
      expect(readAsStringAsync).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    }
  });

  it('bağlam yoksa yakalama hatası fırlatır', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    try {
      await expect(captureStageImage({})).rejects.toBeInstanceOf(StageCaptureError);
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    }
  });
});
