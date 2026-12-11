import { useState, useEffect, useRef, useCallback } from "react";
import {
  Camera,
  SwitchCamera,
  RotateCcw,
  Trash2,
  Upload,
  Check,
  AlertCircle,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import {
  CAMERA_IMAGE_MIME,
  CAMERA_IMAGE_QUALITY,
  CAMERA_FALLBACK_QUALITY,
  createCaptureFilename,
  blobToCaptureFile,
  mapCameraError,
  stopMediaStream,
  buildCameraConstraintAttempts,
} from "../../utils/cameraHelpers";

const CAPTURE_GUIDANCE = [
  "Capture the entire product label within the frame",
  "Keep the camera steady while taking the shot",
  "Ensure bright, even lighting on printed text",
  "Avoid reflections and glossy surface glare",
  "Keep all statutory text sharp and readable",
  "Capture front, back, and side panels separately",
];

const canvasToJpegBlob = (canvas, quality) =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), CAMERA_IMAGE_MIME, quality);
  });

export const CameraCaptureModal = ({
  isOpen,
  onClose,
  remainingSlots = 5,
  maxFileSizeBytes = 10 * 1024 * 1024,
  onUploadCaptured,
  isUploading = false,
  uploadProgress = 0,
}) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const sequenceRef = useRef(1);
  const capturedRef = useRef([]);
  const pendingPreviewRef = useRef(null);
  const mountedRef = useRef(true);

  const [isInitializing, setIsInitializing] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [facingMode, setFacingMode] = useState("environment");
  const [capturedItems, setCapturedItems] = useState([]);
  const [pendingPreview, setPendingPreview] = useState(null);
  const [retakeTargetId, setRetakeTargetId] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const revokeUrl = (url) => {
    if (url) {
      URL.revokeObjectURL(url);
    }
  };

  const stopCamera = useCallback(() => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearAllPreviews = useCallback(() => {
    for (const item of capturedRef.current) {
      revokeUrl(item.previewUrl);
    }
    capturedRef.current = [];
    setCapturedItems([]);

    if (pendingPreviewRef.current?.previewUrl) {
      revokeUrl(pendingPreviewRef.current.previewUrl);
    }
    pendingPreviewRef.current = null;
    setPendingPreview(null);
    setRetakeTargetId(null);
  }, []);

  const refreshCameraList = useCallback(async () => {
    if (!navigator?.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === "videoinput");
      if (mountedRef.current) {
        setCameras(videoInputs);
      }
    } catch {
      // Enumeration is best-effort
    }
  }, []);

  const startCamera = useCallback(
    async ({ deviceId = "", preferredFacingMode = "environment" } = {}) => {
      await Promise.resolve();
      if (!mountedRef.current) return;

      stopCamera();
      setCameraError(null);
      setIsInitializing(true);

      if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        setIsInitializing(false);
        setCameraError(mapCameraError({ name: "SecurityError" }));
        return;
      }

      if (!navigator?.mediaDevices?.getUserMedia) {
        setIsInitializing(false);
        setCameraError(
          mapCameraError({
            name: "NotFoundError",
            message: "This browser does not support camera capture.",
          })
        );
        return;
      }

      const attempts = buildCameraConstraintAttempts({
        deviceId,
        preferredFacingMode,
      });

      let acquiredStream = null;
      let lastError = null;

      for (const constraints of attempts) {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastError = err;
          if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
            break;
          }
        }
      }

      if (!mountedRef.current) {
        stopMediaStream(acquiredStream);
        return;
      }

      if (!acquiredStream) {
        setIsInitializing(false);
        setCameraError(mapCameraError(lastError));
        return;
      }

      streamRef.current = acquiredStream;
      if (videoRef.current) {
        videoRef.current.srcObject = acquiredStream;
        try {
          await videoRef.current.play();
        } catch {
          // Autoplay attribute handles playback once metadata loads
        }
      }

      const activeTrack = acquiredStream.getVideoTracks?.()[0];
      const activeSettings = activeTrack?.getSettings?.();
      if (activeSettings?.deviceId && !deviceId) {
        setSelectedDeviceId(activeSettings.deviceId);
      }

      await refreshCameraList();
      if (mountedRef.current) {
        setIsInitializing(false);
      }
    },
    [refreshCameraList, stopCamera]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
      clearAllPreviews();
    };
  }, [clearAllPreviews, stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    const initCamera = async () => {
      await startCamera({
        deviceId: selectedDeviceId,
        preferredFacingMode: facingMode,
      });
      if (cancelled) {
        stopCamera();
      }
    };
    initCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
    // Intentionally start/stop only on modal open/close transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleCloseModal = () => {
    if (isUploading) return;
    stopCamera();
    clearAllPreviews();
    onClose();
  };

  const handleSwitchCamera = async (nextDeviceId = "") => {
    if (nextDeviceId) {
      setSelectedDeviceId(nextDeviceId);
      await startCamera({ deviceId: nextDeviceId, preferredFacingMode: facingMode });
      return;
    }

    if (cameras.length > 1 && selectedDeviceId) {
      const currentIdx = cameras.findIndex((c) => c.deviceId === selectedDeviceId);
      const nextCam = cameras[(currentIdx + 1) % cameras.length];
      if (nextCam?.deviceId) {
        setSelectedDeviceId(nextCam.deviceId);
        await startCamera({ deviceId: nextCam.deviceId, preferredFacingMode: facingMode });
        return;
      }
    }

    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    setSelectedDeviceId("");
    await startCamera({ deviceId: "", preferredFacingMode: nextFacing });
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return;
    }

    const effectiveMax = retakeTargetId ? remainingSlots : remainingSlots - capturedItems.length;
    if (effectiveMax <= 0) {
      return;
    }

    setIsCapturing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      let blob = await canvasToJpegBlob(canvas, CAMERA_IMAGE_QUALITY);
      if (blob && blob.size > maxFileSizeBytes) {
        blob = await canvasToJpegBlob(canvas, CAMERA_FALLBACK_QUALITY);
      }

      const filename = createCaptureFilename(Date.now(), sequenceRef.current++);
      const file = blobToCaptureFile(blob, filename, maxFileSizeBytes);
      const previewUrl = URL.createObjectURL(file);

      if (pendingPreviewRef.current?.previewUrl) {
        revokeUrl(pendingPreviewRef.current.previewUrl);
      }

      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        filename,
        sizeLabel: `${(file.size / 1024).toFixed(0)} KB`,
      };

      pendingPreviewRef.current = item;
      setPendingPreview(item);
    } catch (err) {
      setCameraError({
        code: "CAPTURE_FAILED",
        message: err.message || "Failed to capture photograph from camera.",
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleKeepPreview = () => {
    if (!pendingPreview) return;

    if (retakeTargetId) {
      const updated = capturedRef.current.map((item) => {
        if (item.id === retakeTargetId) {
          revokeUrl(item.previewUrl);
          return pendingPreview;
        }
        return item;
      });
      capturedRef.current = updated;
      setCapturedItems(updated);
      setRetakeTargetId(null);
    } else {
      const nextList = [...capturedRef.current, pendingPreview];
      capturedRef.current = nextList;
      setCapturedItems(nextList);
    }

    pendingPreviewRef.current = null;
    setPendingPreview(null);
  };

  const handleRetakeCurrent = () => {
    if (pendingPreviewRef.current?.previewUrl) {
      revokeUrl(pendingPreviewRef.current.previewUrl);
    }
    pendingPreviewRef.current = null;
    setPendingPreview(null);
  };

  const handleStartRetakeItem = (itemId) => {
    if (pendingPreviewRef.current?.previewUrl) {
      revokeUrl(pendingPreviewRef.current.previewUrl);
    }
    pendingPreviewRef.current = null;
    setPendingPreview(null);
    setRetakeTargetId(itemId);
  };

  const handleRemoveCapturedItem = (itemId) => {
    const target = capturedRef.current.find((item) => item.id === itemId);
    if (target) {
      revokeUrl(target.previewUrl);
    }
    const filtered = capturedRef.current.filter((item) => item.id !== itemId);
    capturedRef.current = filtered;
    setCapturedItems(filtered);
    if (retakeTargetId === itemId) {
      setRetakeTargetId(null);
    }
  };

  const handleConfirmUpload = async () => {
    const filesToUpload = [...capturedRef.current.map((c) => c.file)];
    if (!filesToUpload.length) return;

    const succeeded = await onUploadCaptured(filesToUpload);
    if (succeeded) {
      stopCamera();
      clearAllPreviews();
      onClose();
    }
  };

  const slotsRemainingAfterCaptures = Math.max(0, remainingSlots - capturedItems.length);
  const canCaptureMore = Boolean(retakeTargetId) || slotsRemainingAfterCaptures > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="Capture Label Photographs"
      description="Take clear photographs of all product label panels directly into this assessment."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
        {/* Slots & Guidance Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs">
          <div className="flex items-center gap-2 text-teal-900 font-semibold">
            <Camera className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Captured: <strong>{capturedItems.length}</strong> • Remaining assessment slots:{" "}
              <strong>{slotsRemainingAfterCaptures}</strong>
            </span>
          </div>
          {retakeTargetId && (
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
              Retaking selected capture
            </span>
          )}
        </div>

        {/* Camera Viewport / Preview Area */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 aspect-[4/3] sm:aspect-video flex items-center justify-center">
          {cameraError ? (
            <div className="p-6 text-center max-w-md space-y-3 text-white">
              <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-300 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold">Camera Unavailable</p>
              <p className="text-xs text-slate-300 leading-relaxed">{cameraError.message}</p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={() =>
                    startCamera({
                      deviceId: selectedDeviceId,
                      preferredFacingMode: facingMode,
                    })
                  }
                >
                  Retry Camera
                </Button>
                <Button variant="ghost" size="sm" onClick={handleCloseModal}>
                  Use File Upload
                </Button>
              </div>
            </div>
          ) : pendingPreview ? (
            <img
              src={pendingPreview.previewUrl}
              alt="Captured label preview"
              className="w-full h-full object-contain bg-slate-950"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain"
              />
              {isInitializing && (
                <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center gap-2 text-xs text-slate-200">
                  <RefreshCw className="w-5 h-5 animate-spin text-teal-400" />
                  <span>Starting camera preview...</span>
                </div>
              )}
              {!isInitializing && (
                <div className="pointer-events-none absolute inset-4 border border-dashed border-white/30 rounded-xl" />
              )}
            </>
          )}
        </div>

        {/* Camera Controls */}
        {!cameraError && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {pendingPreview ? (
              <div className="w-full flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-600">
                  Check sharpness and readability before keeping this shot ({pendingPreview.sizeLabel}).
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={RotateCcw}
                    onClick={handleRetakeCurrent}
                    disabled={isUploading}
                  >
                    Retake
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Check}
                    onClick={handleKeepPreview}
                    disabled={isUploading}
                  >
                    {retakeTargetId ? "Replace Photo" : "Use Photo"}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  {cameras.length > 1 && (
                    <select
                      aria-label="Select camera device"
                      value={selectedDeviceId}
                      onChange={(e) => handleSwitchCamera(e.target.value)}
                      disabled={isInitializing || isUploading}
                      className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700"
                    >
                      {cameras.map((cam, idx) => (
                        <option key={cam.deviceId || idx} value={cam.deviceId}>
                          {cam.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    icon={SwitchCamera}
                    onClick={() => handleSwitchCamera("")}
                    disabled={isInitializing || isUploading}
                  >
                    Switch Camera
                  </Button>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  icon={Camera}
                  onClick={handleCaptureFrame}
                  disabled={isInitializing || isCapturing || !canCaptureMore || isUploading}
                  className="ml-auto"
                >
                  {!canCaptureMore
                    ? "5-Image Limit Reached"
                    : retakeTargetId
                    ? "Capture Replacement"
                    : "Capture Photo"}
                </Button>
              </>
            )}
          </div>
        )}

        {/* Captured Thumbnails Queue */}
        {capturedItems.length > 0 && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 uppercase tracking-wide">
                Captured Photos Ready to Upload ({capturedItems.length})
              </span>
              <span className="text-slate-500">JPEG • Max 10MB each</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {capturedItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={`relative rounded-xl overflow-hidden border bg-white aspect-square ${
                    retakeTargetId === item.id ? "border-amber-500 ring-2 ring-amber-400/40" : "border-slate-200"
                  }`}
                >
                  <img
                    src={item.previewUrl}
                    alt={`Capture ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStartRetakeItem(item.id)}
                      disabled={isUploading}
                      title="Retake this capture"
                      aria-label={`Retake capture ${idx + 1}`}
                      className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveCapturedItem(item.id)}
                      disabled={isUploading}
                      title="Remove this capture"
                      aria-label={`Remove capture ${idx + 1}`}
                      className="p-1.5 rounded-lg bg-rose-600/90 text-white hover:bg-rose-700 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 px-2 py-1 bg-slate-950/75 text-white text-[10px] flex items-center justify-between gap-1">
                    <span className="truncate">Shot #{idx + 1}</span>
                    <span className="shrink-0 text-slate-300">{item.sizeLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quality Guidance Checklist */}
        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-teal-700" />
            <span>OCR Label Capture Tips</span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-600 list-disc list-inside">
            {CAPTURE_GUIDANCE.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* Upload Progress */}
        {isUploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Uploading captured photographs...</span>
              <span className="font-mono font-semibold">{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-teal-700 transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCloseModal}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Upload}
            onClick={handleConfirmUpload}
            disabled={capturedItems.length === 0 || Boolean(pendingPreview) || isUploading}
            isLoading={isUploading}
          >
            {isUploading
              ? `Uploading ${uploadProgress}%`
              : `Upload Captured Images (${capturedItems.length})`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default CameraCaptureModal;
