import { plantCellModel, type ThemeTokens } from '@medsight/shared';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Group } from 'three';

import plantCellGlb from '../../../../assets/models/nih-ornek/plant-cell-nih3d-small.glb';

type StageProps = {
  tokens: ThemeTokens;
  rotation: [number, number, number];
  zoom: number;
  onReady: (capture: () => string) => void;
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

function CaptureBridge({ onReady }: { onReady: (capture: () => string) => void }) {
  const { gl } = useThree();
  useEffect(() => {
    onReady(() => {
      const canvas = gl.domElement as { toDataURL?: (type?: string, quality?: number) => string };
      if (typeof canvas.toDataURL === 'function') {
        return canvas.toDataURL('image/jpeg', 0.72);
      }
      return '';
    });
  }, [gl, onReady]);
  return null;
}

function PlantCellModel({
  uri,
  rotation,
  zoom,
}: {
  uri: string;
  rotation: [number, number, number];
  zoom: number;
}) {
  const gltf = useLoader(GLTFLoader, uri);
  const scene = useMemo(() => gltf.scene.clone(true) as Group, [gltf.scene]);
  return <primitive object={scene} rotation={rotation} scale={zoom} />;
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

export function PlantCellStage({ tokens, rotation, zoom, onReady, onError }: StageProps) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    try {
      const next = resolveGlbUri(plantCellGlb);
      if (!next) {
        onError();
        return;
      }
      setUri(next);
    } catch {
      onError();
    }
  }, [onError]);

  if (!uri) {
    return <View style={{ flex: 1, backgroundColor: tokens.bg }} />;
  }

  return (
    <View style={{ flex: 1, minHeight: 280, backgroundColor: tokens.bg }}>
      <StageErrorBoundary onError={onError}>
        <Canvas
          camera={{ position: [0, 0, 3.2], fov: 45 }}
          gl={{ preserveDrawingBuffer: true }}
          onCreated={({ gl }) => {
            gl.setClearColor(tokens.bg);
          }}
          style={{ flex: 1 }}
        >
          <ambientLight intensity={0.75} />
          <directionalLight position={[2, 3, 4]} intensity={1.1} />
          <Suspense fallback={null}>
            <PlantCellModel uri={uri} rotation={rotation} zoom={zoom} />
          </Suspense>
          <CaptureBridge onReady={onReady} />
        </Canvas>
      </StageErrorBoundary>
    </View>
  );
}

export const plantCellAssetName = plantCellModel.assetPath;
