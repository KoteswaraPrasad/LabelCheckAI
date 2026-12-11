export const CAMERA_IMAGE_MIME = "image/jpeg";
export const CAMERA_IMAGE_QUALITY = 0.92;
export const CAMERA_FALLBACK_QUALITY = 0.8;

/**
 * Generates a unique, human-readable filename for a captured packaging label image.
 */
export const createCaptureFilename = (timestamp = Date.now(), sequence = 1) =>
  `label-capture-${timestamp}-${sequence}.jpg`;

/**
 * Converts a canvas Blob into a validated JPEG File compatible with imageService.
 */
export const blobToCaptureFile = (blob, filename, maxFileSizeBytes = 10 * 1024 * 1024) => {
  if (!blob || !(blob instanceof Blob) || blob.size === 0) {
    throw new Error("Captured image frame was empty. Please try capturing again.");
  }

  if (blob.size > maxFileSizeBytes) {
    throw new Error("Captured image exceeds the 10MB file size limit.");
  }

  const mimeType = blob.type && blob.type.startsWith("image/") ? blob.type : CAMERA_IMAGE_MIME;
  return new File([blob], filename, {
    type: mimeType,
    lastModified: Date.now(),
  });
};

/**
 * Maps browser MediaDevices / getUserMedia errors to actionable user messages.
 */
export const mapCameraError = (error) => {
  const name = error?.name || "";
  const message = String(error?.message || "").toLowerCase();

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    message.includes("permission denied") ||
    message.includes("permission dismissed")
  ) {
    return {
      code: "PERMISSION_DENIED",
      message:
        "Camera permission was denied. Allow camera access in your browser settings to take photos, or use 'Upload Images' to select files instead.",
    };
  }

  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return {
      code: "NO_CAMERA",
      message:
        "No camera was detected on this device. Use the 'Upload Images' option to upload label photographs from your device.",
    };
  }

  if (name === "NotReadableError" || name === "TrackStartError") {
    return {
      code: "CAMERA_IN_USE",
      message:
        "Your camera is currently busy or unavailable because another application is using it. Close other camera apps and retry.",
    };
  }

  if (name === "SecurityError" || message.includes("secure context") || message.includes("https")) {
    return {
      code: "INSECURE_CONTEXT",
      message:
        "Camera access requires a secure HTTPS connection (or localhost). Open LabelCheckAI over HTTPS to use your camera.",
    };
  }

  return {
    code: "CAMERA_ERROR",
    message: error?.message || "Unable to access device camera. You can still upload image files directly.",
  };
};

/**
 * Stops every track on a MediaStream safely so the camera hardware indicator turns off.
 */
export const stopMediaStream = (stream) => {
  if (!stream || typeof stream.getTracks !== "function") return 0;
  let stoppedCount = 0;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
      stoppedCount += 1;
    } catch {
      // Ignore individual track stop errors during teardown
    }
  }
  return stoppedCount;
};

/**
 * Builds prioritized MediaTrackConstraints preferring rear-facing cameras on mobile,
 * with graceful fallbacks when only a front/desktop webcam is available.
 */
export const buildCameraConstraintAttempts = ({
  deviceId = "",
  preferredFacingMode = "environment",
} = {}) => {
  if (deviceId) {
    return [
      {
        video: {
          deviceId: { exact: deviceId },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      },
      {
        video: { deviceId: { ideal: deviceId } },
        audio: false,
      },
      { video: true, audio: false },
    ];
  }

  const alternateFacingMode =
    preferredFacingMode === "environment" ? "user" : "environment";

  return [
    {
      video: {
        facingMode: { ideal: preferredFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    },
    {
      video: { facingMode: alternateFacingMode },
      audio: false,
    },
    { video: true, audio: false },
  ];
};
