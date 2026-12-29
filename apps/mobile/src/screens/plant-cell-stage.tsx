import { plantCellModel, type ThemeTokens } from '@medsight/shared';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { Asset } from 'expo-asset';
import { Component, memo, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, View } from 'react-native';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Group } from 'three';

import plantCellGlb from '../../../../assets/models/nih-ornek/plant-cell-nih3d-small.glb';
import { captureStageImage } from '@/screens/capture-stage';

type StageProps = {
  tokens: ThemeTokens;
  rotation: [number, number, number];
  zoom: number;
  pan: { x: number; y: number };
  onReady: (capture: () => Promise<string>) => void;
  onError: () => void;
};

function resolveGlbUri(mod: unknown): string | null {
  if (typeof mod === 'string' && mod.length > 0) return mod;
  if (typeof mod === 'number') {
    return Image.resolveAssetSource(mod)?.uri ?? null;
  }
  if (mod && typeof mod === 'object' && 'uri' in mod && typeof mod.uri === 'string') {
    return mod.uri;
  }
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return resolveGlbUri(mod.default);
  }
  return null;
}

async function loadGlbUri(mod: unknown): Promise<string | null> {
  if (Platform.OS !== 'web' && typeof mod === 'number') {
    const asset = Asset.fromModule(mod);
    await asset.downloadAsync();
    return asset.localUri ?? asset.uri ?? null;
  }
  return resolveGlbUri(mod);
}

function DemandInvalidator({ token }: { token: string }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [invalidate, token]);
  return null;
}

function CaptureBridge({ onReady }: { onReady: (capture: () => Promise<string>) => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    onReady(async () => {
      (gl as typeof gl & { render: (nextScene: typeof scene, nextCamera: typeof camera) => void }).render(scene, camera);
      return captureStageImage(gl);
    });
  }, [camera, gl, onReady, scene]);
  return null;
}

function PlantCellModel({
  uri,
  rotation,
  zoom,
  pan,
}: {
  uri: string;
  rotation: [number, number, number];
  zoom: number;
  pan: { x: number; y: number };
}) {
  const gltf = useLoader(GLTFLoader, uri);
  const scene = useMemo(() => gltf.scene.clone(true) as Group, [gltf.scene]);
  return <primitive object={scene} rotation={rotation} scale={zoom} position={[pan.x / 80, -pan.y / 80, 0]} />;
}

class StageErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

function PlantCellStageInner({ tokens, rotation, zoom, pan, onReady, onError }: StageProps) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadGlbUri(plantCellGlb)
      .then((next) => {
        if (cancelled) return;
        if (!next) {
          onError();
          return;
        }
        setUri(next);
      })
      .catch(() => {
        if (!cancelled) onError();
      });
    return () => {
      cancelled = true;
    };
  }, [onError]);

  if (!uri) {
    return <View style={{ flex: 1, backgroundColor: tokens.bg }} />;
  }

  return (
    <View style={{ flex: 1, width: '100%', height: '100%', backgroundColor: tokens.bg }}>
      <StageErrorBoundary onError={onError}>
        <View pointerEvents="none" style={{ flex: 1, width: '100%', height: '100%' }}>
          <Canvas
            camera={{ position: [0, 0, 3.2], fov: 45 }}
            dpr={[1, 1.5]}
            frameloop="demand"
            gl={{ preserveDrawingBuffer: true }}
            onCreated={({ gl, invalidate }) => {
              gl.setClearColor(tokens.bg);
              invalidate();
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <ambientLight intensity={0.75} />
            <directionalLight position={[2, 3, 4]} intensity={1.1} />
            <Suspense fallback={null}>
              <PlantCellModel uri={uri} rotation={rotation} zoom={zoom} pan={pan} />
            </Suspense>
            <DemandInvalidator token={`${rotation.join(',')}|${zoom}|${pan.x}|${pan.y}`} />
            <CaptureBridge onReady={onReady} />
          </Canvas>
        </View>
      </StageErrorBoundary>
    </View>
  );
}

export const PlantCellStage = memo(PlantCellStageInner);

export const plantCellAssetName = plantCellModel.assetPath;
