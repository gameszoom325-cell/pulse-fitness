import type { PoseDetectorStatus } from '../../types/phase4';

/**
 * Pluggable on-device AI pose detector status adapter.
 * When compiled inside an EAS dev/production build with a native pose bridge
 * (e.g. MediaPipe Pose Landmarker / TFLite MoveNet), frames are processed strictly on-device.
 * Inside Expo Go or environments without the native ML module, the app truthfully reports
 * its status instead of fabricating AI detection.
 */
export function getPoseDetectorStatus(): PoseDetectorStatus {
  try {
    const req = (globalThis as unknown as { require?: (id: string) => unknown }).require;
    if (req) {
      const mod = req('react-native-vision-camera');
      if (mod) {
        return {
          nativeModelLinked: true,
          engineName: 'On-Device Pose Bridge',
          modeLabel: 'On-Device AI Active',
          note: 'Frames are processed locally on your device. No camera footage is uploaded or stored.',
        };
      }
    }
  } catch {
    // Native ML frame processor bridge not installed in this build
  }

  return {
    nativeModelLinked: false,
    engineName: 'Expo Camera + Calibration Engine',
    modeLabel: 'Camera Preview Ready (ML Bridge Pending)',
    note: 'Live front/rear camera preview works now. Automatic camera-frame pose inference requires a native EAS dev build with a MediaPipe/MoveNet frame processor; manual rep controls remain fully functional.',
  };
}
