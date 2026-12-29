declare module 'three' {
  export class Group {
    clone(recursive?: boolean): Group;
  }

  export class AmbientLight {
    intensity: number;
  }

  export class DirectionalLight {
    intensity: number;
    position: { set: (x: number, y: number, z: number) => void };
  }

  export class WebGLRenderer {
    domElement: { toDataURL?: (type?: string, quality?: number) => string };
    setClearColor: (color: string) => void;
    getContext: () => unknown;
  }
}

declare module 'three/examples/jsm/loaders/GLTFLoader.js' {
  import type { Group } from 'three';

  export class GLTFLoader {
    load(
      url: string,
      onLoad: (gltf: { scene: Group }) => void,
      onProgress?: (event: ProgressEvent) => void,
      onError?: (error: unknown) => void,
    ): void;
  }
}
