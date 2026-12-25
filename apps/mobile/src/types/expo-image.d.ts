declare module 'expo-image-picker' {
  export function requestCameraPermissionsAsync(): Promise<{ granted: boolean }>;
  export function requestMediaLibraryPermissionsAsync(): Promise<{ granted: boolean }>;
  export function launchCameraAsync(options?: {
    quality?: number;
    exif?: boolean;
  }): Promise<{ canceled: boolean; assets: Array<{ uri: string }> | null }>;
  export function launchImageLibraryAsync(options?: {
    quality?: number;
    exif?: boolean;
    mediaTypes?: string[];
  }): Promise<{ canceled: boolean; assets: Array<{ uri: string }> | null }>;
}

declare module 'expo-image-manipulator' {
  export const SaveFormat: { JPEG: string };
  export function manipulateAsync(
    uri: string,
    actions: Array<{ resize: { width: number } }>,
    options?: { compress?: number; format?: string; base64?: boolean },
  ): Promise<{ uri: string; width: number; height: number; base64?: string }>;
}
