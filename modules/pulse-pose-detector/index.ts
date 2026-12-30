import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';
import type React from 'react';
import { Platform, type ViewProps } from 'react-native';
import type { PoseFrame } from '../../src/types/phase4';

export interface PoseDetectedNativeEvent {
  nativeEvent: {
    detected: boolean;
    avgConfidence: number;
    timestampMs: number;
    frameWidth: number;
    frameHeight: number;
    landmarks: PoseFrame;
  };
}

export interface ModelStatusNativeEvent {
  nativeEvent: {
    ready: boolean;
    engine: string;
    message: string;
  };
}

export interface CameraErrorNativeEvent {
  nativeEvent: {
    message: string;
  };
}

export interface PulsePoseCameraViewProps extends ViewProps {
  facing?: 'front' | 'back';
  active?: boolean;
  targetFps?: number;
  onPoseDetected?: (event: PoseDetectedNativeEvent) => void;
  onModelStatus?: (event: ModelStatusNativeEvent) => void;
  onCameraError?: (event: CameraErrorNativeEvent) => void;
}

let cachedAvailable: boolean | null = null;

export function isNativePoseDetectorAvailable(): boolean {
  if (Platform.OS !== 'android') return false;
  if (cachedAvailable !== null) return cachedAvailable;
  try {
    const mod = requireNativeModule<{ isAvailable: () => boolean }>('PulsePoseDetector');
    cachedAvailable = Boolean(mod?.isAvailable?.());
  } catch {
    cachedAvailable = false;
  }
  return cachedAvailable;
}

let NativePoseView: React.ComponentType<PulsePoseCameraViewProps> | null = null;

export function getNativePoseCameraView(): React.ComponentType<PulsePoseCameraViewProps> | null {
  if (!isNativePoseDetectorAvailable()) return null;
  if (!NativePoseView) {
    try {
      NativePoseView = requireNativeViewManager<PulsePoseCameraViewProps>('PulsePoseDetector');
    } catch {
      NativePoseView = null;
    }
  }
  return NativePoseView;
}
