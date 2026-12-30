package expo.modules.pulsepose

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import android.view.ViewGroup
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.framework.image.MPImage
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Native CameraX + Google MediaPipe Pose Landmarker view.
 * Runs 100% on-device: no frames are ever recorded, stored, or uploaded.
 */
class PulsePoseCameraView(
  context: Context,
  appContext: AppContext
) : ExpoView(context, appContext) {

  private val onPoseDetected by EventDispatcher()
  private val onModelStatus by EventDispatcher()
  private val onCameraError by EventDispatcher()

  private val previewView = PreviewView(context).apply {
    layoutParams = LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT
    )
    scaleType = PreviewView.ScaleType.FILL_CENTER
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
  }

  private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private var cameraProvider: ProcessCameraProvider? = null
  private var poseLandmarker: PoseLandmarker? = null

  private var facing: String = "front"
  private var isActive: Boolean = true
  private var targetFps: Int = 15
  private var lastAnalyzedMs: Long = 0L
  private var isCameraBound: Boolean = false
  private var isModelReady: Boolean = false

  // Official MediaPipe Pose Landmarker indices mapped to PULSE LandmarkName keys
  private val landmarkMap = listOf(
    0 to "nose",
    11 to "left_shoulder",
    12 to "right_shoulder",
    13 to "left_elbow",
    14 to "right_elbow",
    15 to "left_wrist",
    16 to "right_wrist",
    23 to "left_hip",
    24 to "right_hip",
    25 to "left_knee",
    26 to "right_knee",
    27 to "left_ankle",
    28 to "right_ankle"
  )

  init {
    addView(previewView)
    setupLandmarker()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (isActive) {
      startCamera()
    }
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    stopCamera()
  }

  fun setFacing(nextFacing: String) {
    val normalized = if (nextFacing == "back") "back" else "front"
    if (normalized == facing) return
    facing = normalized
    if (isActive && isAttachedToWindow) {
      startCamera()
    }
  }

  fun setActive(active: Boolean) {
    if (active == isActive) return
    isActive = active
    if (isActive && isAttachedToWindow) {
      startCamera()
    } else {
      stopCamera()
    }
  }

  fun setTargetFps(fps: Int) {
    targetFps = fps.coerceIn(5, 30)
  }

  private fun setupLandmarker() {
    analysisExecutor.execute {
      try {
        val baseOptions = BaseOptions.builder()
          .setModelAssetPath("pose_landmarker_lite.task")
          .setDelegate(Delegate.CPU)
          .build()

        val options = PoseLandmarker.PoseLandmarkerOptions.builder()
          .setBaseOptions(baseOptions)
          .setRunningMode(RunningMode.LIVE_STREAM)
          .setNumPoses(1)
          .setMinPoseDetectionConfidence(0.5f)
          .setMinPosePresenceConfidence(0.5f)
          .setMinTrackingConfidence(0.5f)
          .setResultListener { result, input ->
            handlePoseResult(result, input.width, input.height)
          }
          .setErrorListener { error ->
            post {
              onCameraError(mapOf("message" to (error.message ?: "Pose detection error")))
            }
          }
          .build()

        poseLandmarker = PoseLandmarker.createFromOptions(context, options)
        isModelReady = true
        post {
          onModelStatus(
            mapOf(
              "ready" to true,
              "engine" to "MediaPipe Pose Landmarker (Lite)",
              "message" to "On-device AI pose tracking active."
            )
          )
        }
      } catch (e: Exception) {
        isModelReady = false
        post {
          onModelStatus(
            mapOf(
              "ready" to false,
              "engine" to "MediaPipe Pose Landmarker",
              "message" to (e.message ?: "Failed to initialize pose model.")
            )
          )
        }
      }
    }
  }

  private fun startCamera() {
    val hasPerm = ContextCompat.checkSelfPermission(
      context,
      Manifest.permission.CAMERA
    ) == PackageManager.PERMISSION_GRANTED
    if (!hasPerm) {
      onCameraError(mapOf("message" to "Camera permission denied."))
      return
    }

    val lifecycleOwner = appContext.currentActivity as? LifecycleOwner
    if (lifecycleOwner == null) {
      onCameraError(mapOf("message" to "Activity lifecycle unavailable."))
      return
    }

    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      try {
        val provider = future.get()
        cameraProvider = provider
        provider.unbindAll()

        val preview = Preview.Builder()
          .build()
          .also { it.setSurfaceProvider(previewView.surfaceProvider) }

        val imageAnalysis = ImageAnalysis.Builder()
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
          .also {
            it.setAnalyzer(analysisExecutor) { proxy ->
              analyzeFrame(proxy)
            }
          }

        val selector = if (facing == "back") {
          CameraSelector.DEFAULT_BACK_CAMERA
        } else {
          CameraSelector.DEFAULT_FRONT_CAMERA
        }

        provider.bindToLifecycle(lifecycleOwner, selector, preview, imageAnalysis)
        isCameraBound = true
      } catch (e: Exception) {
        isCameraBound = false
        onCameraError(mapOf("message" to (e.message ?: "Unable to start camera.")))
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun stopCamera() {
    if (!isCameraBound) return
    ContextCompat.getMainExecutor(context).execute {
      try {
        cameraProvider?.unbindAll()
      } catch (_: Exception) {
      } finally {
        isCameraBound = false
      }
    }
  }

  @SuppressLint("UnsafeOptInUsageError")
  private fun analyzeFrame(imageProxy: ImageProxy) {
    try {
      if (!isActive || !isModelReady) return
      val now = SystemClock.uptimeMillis()
      val minIntervalMs = (1000L / targetFps.coerceAtLeast(1))
      if (now - lastAnalyzedMs < minIntervalMs) return
      lastAnalyzedMs = now

      val landmarker = poseLandmarker ?: return
      val bitmapBuffer = Bitmap.createBitmap(
        imageProxy.width,
        imageProxy.height,
        Bitmap.Config.ARGB_8888
      )
      bitmapBuffer.copyPixelsFromBuffer(imageProxy.planes[0].buffer)

      val rotation = imageProxy.imageInfo.rotationDegrees.toFloat()
      val isFront = facing == "front"

      val matrix = Matrix().apply {
        if (rotation != 0f) {
          postRotate(rotation)
        }
        if (isFront) {
          postScale(-1f, 1f)
        }
      }

      val rotatedBitmap = Bitmap.createBitmap(
        bitmapBuffer,
        0,
        0,
        bitmapBuffer.width,
        bitmapBuffer.height,
        matrix,
        true
      )
      if (rotatedBitmap != bitmapBuffer) {
        bitmapBuffer.recycle()
      }

      val mpImage: MPImage = BitmapImageBuilder(rotatedBitmap).build()
      landmarker.detectAsync(mpImage, now)
    } catch (_: Exception) {
      // Skip corrupted frame cleanly without crashing the stream
    } finally {
      imageProxy.close()
    }
  }

  private fun handlePoseResult(result: PoseLandmarkerResult, frameWidth: Int, frameHeight: Int) {
    val poses = result.landmarks()
    if (poses.isEmpty()) {
      post {
        onPoseDetected(
          mapOf(
            "detected" to false,
            "avgConfidence" to 0.0,
            "timestampMs" to result.timestampMs(),
            "frameWidth" to frameWidth,
            "frameHeight" to frameHeight,
            "landmarks" to emptyMap<String, Any>()
          )
        )
      }
      return
    }

    val firstPose = poses[0]
    val outLandmarks = HashMap<String, Map<String, Any>>()
    var confSum = 0.0
    var confCount = 0

    for ((idx, key) in landmarkMap) {
      if (idx < firstPose.size) {
        val lm = firstPose[idx]
        val visibility = lm.visibility().orElse(0f).toDouble()
        val presence = lm.presence().orElse(visibility.toFloat()).toDouble()
        val conf = Math.min(visibility, presence).coerceIn(0.0, 1.0)
        outLandmarks[key] = mapOf(
          "name" to key,
          "x" to lm.x().toDouble().coerceIn(0.0, 1.0),
          "y" to lm.y().toDouble().coerceIn(0.0, 1.0),
          "confidence" to conf
        )
        confSum += conf
        confCount += 1
      }
    }

    val avgConfidence = if (confCount > 0) confSum / confCount else 0.0
    post {
      onPoseDetected(
        mapOf(
          "detected" to true,
          "avgConfidence" to avgConfidence,
          "timestampMs" to result.timestampMs(),
          "frameWidth" to frameWidth,
          "frameHeight" to frameHeight,
          "landmarks" to outLandmarks
        )
      )
    }
  }

  fun release() {
    stopCamera()
    analysisExecutor.execute {
      try {
        poseLandmarker?.close()
      } catch (_: Exception) {
      } finally {
        poseLandmarker = null
      }
    }
    analysisExecutor.shutdown()
  }
}
