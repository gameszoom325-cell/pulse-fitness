import { isNativePoseDetectorAvailable } from '../../../modules/pulse-pose-detector';
import type { PoseDetectorStatus } from '../../types/phase4';

/**
 * Checks whether the compiled native Android CameraX + MediaPipe Pose Landmarker
 * module (`modules/pulse-pose-detector`) is linked in the running app binary.
 */
export function getPoseDetectorStatus(): PoseDetectorStatus {
  if (isNativePoseDetectorAvailable()) {
    return {
      nativeModelLinked: true,
      engineName: 'Google MediaPipe Pose Landmarker (Lite)',
      modeLabel: 'On-Device AI Active',
      note: 'Real-time CameraX + MediaPipe pose estimation runs locally on your device. No camera footage is uploaded or stored.',
    };
  }

  return {
    nativeModelLinked: false,
    engineName: 'Expo Camera (Preview Only)',
    modeLabel: 'Native AI Module Not Linked',
    note: 'Install the built PULSE Android APK (which bundles MediaPipe Pose Landmarker) for automatic on-device pose estimation and rep counting.',
  };
}
