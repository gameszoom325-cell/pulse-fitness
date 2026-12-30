package expo.modules.pulsepose

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PulsePoseModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PulsePoseDetector")

    Function("isAvailable") {
      return@Function true
    }

    View(PulsePoseCameraView::class) {
      Events("onPoseDetected", "onModelStatus", "onCameraError")

      Prop("facing") { view: PulsePoseCameraView, facing: String ->
        view.setFacing(facing)
      }

      Prop("active") { view: PulsePoseCameraView, active: Boolean ->
        view.setActive(active)
      }

      Prop("targetFps") { view: PulsePoseCameraView, fps: Int ->
        view.setTargetFps(fps)
      }

      OnViewDestroys { view: PulsePoseCameraView ->
        view.release()
      }
    }
  }
}
