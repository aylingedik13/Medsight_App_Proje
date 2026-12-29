declare module 'expo-image-picker' {
  export type PermissionResponse = {
    granted: boolean;
    status?: string;
    accessPrivileges?: 'all' | 'limited' | 'none';
  };
  export function getCameraPermissionsAsync(): Promise<PermissionResponse>;
  export function getMediaLibraryPermissionsAsync(): Promise<PermissionResponse>;
  export function requestCameraPermissionsAsync(): Promise<PermissionResponse>;
  export function requestMediaLibraryPermissionsAsync(): Promise<PermissionResponse>;
  export function getPendingResultAsync(): Promise<
    | { canceled: boolean; assets: Array<{ uri: string; width?: number; height?: number }> | null }
    | { code: string; message: string }
    | null
  >;
  export function launchCameraAsync(options?: {
    quality?: number;
    exif?: boolean;
  }): Promise<{ canceled: boolean; assets: Array<{ uri: string; width?: number; height?: number }> | null }>;
  export function launchImageLibraryAsync(options?: {
    quality?: number;
    exif?: boolean;
    mediaTypes?: string[];
  }): Promise<{ canceled: boolean; assets: Array<{ uri: string; width?: number; height?: number }> | null }>;
}

declare module 'expo-image-manipulator' {
  export const SaveFormat: { JPEG: string };
  export function manipulateAsync(
    uri: string,
    actions: Array<{ resize: { width?: number; height?: number } }>,
    options?: { compress?: number; format?: string; base64?: boolean },
  ): Promise<{ uri: string; width: number; height: number; base64?: string }>;
}
