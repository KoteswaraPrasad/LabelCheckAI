import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import assessmentService from "../../services/assessmentService";
import imageService from "../../services/imageService";
import analysisService from "../../services/analysisService";
import {
  ArrowLeft,
  Upload,
  Sparkles,
  Trash2,
  Barcode,
  Calendar,
  AlertTriangle,
  Image as ImageIcon,
  X,
  Maximize2,
  RefreshCw,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import Modal from "../../components/ui/Modal";
import toast from "react-hot-toast";

const MAX_IMAGES_LIMIT = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const AssessmentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [assessment, setAssessment] = useState(null);
  const [images, setImages] = useState([]);
  const [extraction, setExtraction] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // File Upload State
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Image Preview Modal
  const [previewImage, setPreviewImage] = useState(null);

  // Delete Image Target
  const [deletingImageId, setDeletingImageId] = useState(null);

  // AI Extraction State
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Fetch full assessment data
  const loadAssessment = useCallback(async () => {
    try {
      const res = await assessmentService.getAssessmentById(id);
      if (res.success && res.assessment) {
        setAssessment(res.assessment);
        setImages(res.assessment.images || []);
      }
    } catch (err) {
      toast.error(err.message || "Failed to load assessment details");
    }
  }, [id]);

  // Fetch analysis data if applicable
  const loadExtraction = useCallback(async () => {
    try {
      const res = await analysisService.getExtraction(id);
      if (res.success && res.data) {
        setExtraction(res.data);
      }
    } catch {
      // 404 is normal if extraction has not been triggered yet
      setExtraction(null);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setIsLoading(true);
      await Promise.all([loadAssessment(), loadExtraction()]);
      if (active) setIsLoading(false);
    };
    init();
    return () => {
      active = false;
    };
  }, [loadAssessment, loadExtraction]);

  // Handle file selection
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const remainingSlots = MAX_IMAGES_LIMIT - (images.length + selectedFiles.length);
    if (remainingSlots <= 0) {
      toast.error(`Maximum of ${MAX_IMAGES_LIMIT} images allowed per assessment.`);
      return;
    }

    const validFiles = [];
    const newPreviews = [];

    for (const file of files.slice(0, remainingSlots)) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`"${file.name}" is not an accepted format. Only JPG, PNG, and WEBP are allowed.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`"${file.name}" exceeds the 10MB limit.`);
        continue;
      }
      validFiles.push(file);
      newPreviews.push({
        name: file.name,
        size: (file.size / (1024 * 1024)).toFixed(2) + " MB",
        url: URL.createObjectURL(file),
      });
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);
    setFilePreviews((prev) => [...prev, ...newPreviews]);

    // Reset input value to allow selecting same file again if desired
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Remove a pending file from preview queue
  const handleRemovePendingFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFilePreviews((prev) => {
      URL.revokeObjectURL(prev[index]?.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Upload queued files to backend (multipart/form-data field name: `images`)
  const handleUploadImages = async () => {
    if (!selectedFiles.length) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const res = await imageService.uploadAssessmentImages(
        id,
        selectedFiles,
        (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(percentCompleted);
        }
      );

      if (res.success) {
        toast.success("Images uploaded successfully!");
        // Clear pending
        filePreviews.forEach((p) => URL.revokeObjectURL(p.url));
        setSelectedFiles([]);
        setFilePreviews([]);
        // Refresh assessment and image list
        await loadAssessment();
      }
    } catch (err) {
      toast.error(err.message || "Failed to upload images");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Delete uploaded image from Cloudinary & Assessment
  const handleDeleteUploadedImage = async (imageId) => {
    setDeletingImageId(imageId);
    try {
      const res = await imageService.deleteAssessmentImage(id, imageId);
      if (res.success) {
        toast.success("Image deleted successfully.");
        await loadAssessment();
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete image");
    } finally {
      setDeletingImageId(null);
    }
  };

  // Trigger AI analysis / ML extraction
  const handleTriggerAnalysis = async () => {
    if (!images.length) {
      toast.error("Please upload at least one packaging image before analysis.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await analysisService.triggerAnalysis(id);
      if (res.success) {
        toast.success(res.message || "Image analysis completed!");
        setExtraction(res.data);
        await loadAssessment();
      }
    } catch (err) {
      toast.error(err.message || "Failed to run image analysis");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" message="Loading assessment data..." />
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-slate-600">Assessment not found or access denied.</p>
        <Button onClick={() => navigate("/assessments")} icon={ArrowLeft}>
          Back to Assessments
        </Button>
      </div>
    );
  }

  const isEditable = ["draft", "uploaded"].includes(assessment.assessmentStatus);
  const canAnalyze =
    images.length > 0 &&
    ["draft", "uploaded", "failed"].includes(assessment.assessmentStatus);

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate("/assessments")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Assessments
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Assessment #{assessment._id.substring(assessment._id.length - 8)}
            </h1>
            <Badge variant={assessment.assessmentStatus}>
              {assessment.assessmentStatus?.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>

        {/* Action Trigger */}
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            icon={Sparkles}
            onClick={handleTriggerAnalysis}
            isLoading={isAnalyzing}
            disabled={!canAnalyze}
          >
            Run AI Label Extraction
          </Button>
        </div>
      </div>

      {/* Associated Product Overview Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
              Associated Product
            </span>
            <Link
              to={`/products/${assessment.product?._id}`}
              className="text-lg font-bold text-slate-900 hover:text-indigo-600 transition-colors inline-flex items-center gap-1.5 mt-0.5"
            >
              {assessment.product?.productName || "Product"}
            </Link>
            {assessment.product?.brand && (
              <p className="text-xs text-slate-500">
                Brand: <span className="font-medium text-slate-700">{assessment.product.brand}</span>
              </p>
            )}
          </div>
          <Badge variant={assessment.product?.category || "other"}>
            {assessment.product?.category?.replace(/_/g, " ") || "Commodity"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Barcode className="w-4 h-4 text-slate-400" />
            <span>Barcode: <strong>{assessment.product?.barcode || "None"}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span>
              Started:{" "}
              <strong>
                {new Date(assessment.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-400" />
            <span>Images Uploaded: <strong>{images.length} / 5</strong></span>
          </div>
        </div>

        {assessment.notes && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500 font-medium">Assessment Notes:</p>
            <p className="text-xs text-slate-700 mt-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60">
              {assessment.notes}
            </p>
          </div>
        )}
      </Card>

      {/* Image Upload & Management Section */}
      <Card>
        <CardHeader
          title={`Packaging Images (${images.length} / ${MAX_IMAGES_LIMIT})`}
          subtitle="Upload high-resolution label photos (front, back, nutritional facts, MRP declaration)"
        />

        {/* Upload Dropzone (Enabled if under max limit and status is draft/uploaded) */}
        {images.length < MAX_IMAGES_LIMIT && isEditable && (
          <div className="mt-6">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/20 rounded-2xl p-8 text-center cursor-pointer transition-all duration-150 group"
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 group-hover:scale-110 flex items-center justify-center mx-auto mb-3 transition-transform">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Click to browse or drag and drop label images
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports JPG, PNG, WEBP up to 10MB each (Maximum {MAX_IMAGES_LIMIT - images.length} more)
              </p>
            </div>
          </div>
        )}

        {/* Selected Previews to Upload */}
        {filePreviews.length > 0 && (
          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                Files Ready to Upload ({filePreviews.length})
              </span>
              <span className="text-xs text-slate-500">
                Will be uploaded to Cloudinary
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {filePreviews.map((preview, idx) => (
                <div
                  key={idx}
                  className="relative group rounded-xl overflow-hidden border border-slate-300 bg-white shadow-2xs aspect-square"
                >
                  <img
                    src={preview.url}
                    alt={preview.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemovePendingFile(idx);
                      }}
                      className="p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                      title="Remove from queue"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[10px] p-1 truncate">
                    {preview.name}
                  </div>
                </div>
              ))}
            </div>

            {/* Upload Progress Indicator */}
            {isUploading && (
              <div className="mt-4 space-y-1">
                <div className="flex justify-between text-xs text-slate-600 font-medium">
                  <span>Uploading to Cloudinary...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  filePreviews.forEach((p) => URL.revokeObjectURL(p.url));
                  setSelectedFiles([]);
                  setFilePreviews([]);
                }}
                disabled={isUploading}
              >
                Clear Queue
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Upload}
                isLoading={isUploading}
                onClick={handleUploadImages}
              >
                Upload Now
              </Button>
            </div>
          </div>
        )}

        {/* Uploaded Images Gallery */}
        <div className="mt-6">
          <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-3">
            Stored Package Images ({images.length})
          </h4>

          {images.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No images uploaded yet. Upload at least one packaging image above to begin label verification.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {images.map((img) => (
                <div
                  key={img._id}
                  className="group relative rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs aspect-square flex flex-col justify-end"
                >
                  <img
                    src={img.imageUrl}
                    alt={img.originalName || "Package Image"}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />

                  {/* Hover Overlay with Actions */}
                  <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="p-2 rounded-lg bg-white/90 text-slate-800 hover:bg-white transition-colors"
                      title="View Fullscreen"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                    {isEditable && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUploadedImage(img._id)}
                        disabled={deletingImageId === img._id}
                        className="p-2 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                        title="Delete Image"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="relative z-10 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent p-2 text-white">
                    <p className="text-[11px] font-medium truncate">
                      {img.originalName || "Image"}
                    </p>
                    <p className="text-[10px] text-slate-300">
                      {img.format?.toUpperCase()} {img.size ? `• ${(img.size / 1024).toFixed(0)} KB` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* AI Extraction & OCR Results Section */}
      {extraction && (
        <Card>
          <CardHeader
            title="AI Extracted Label Data"
            subtitle={`Model: ${extraction.modelVersion || "FastAPI ML Pipeline"} • Status: ${extraction.processingStatus}`}
            action={
              <Button
                variant="outline"
                size="sm"
                icon={RefreshCw}
                onClick={loadExtraction}
              >
                Refresh Extraction
              </Button>
            }
          />

          {extraction.warnings?.length > 0 && (
            <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Inspection Warnings:</span>
                <ul className="list-disc list-inside mt-1 space-y-0.5">
                  {extraction.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {extraction.extractedFields?.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Extraction in progress or no text fields detected.
            </div>
          ) : (
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Mandatory Label Field</th>
                    <th className="py-3 px-4">Detected Value</th>
                    <th className="py-3 px-4">Confidence Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {extraction.extractedFields.map((field, idx) => {
                    const conf = field.confidence !== null && field.confidence !== undefined
                      ? Math.round(field.confidence * 100)
                      : null;

                    return (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-medium text-slate-800 capitalize">
                          {field.fieldName?.replace(/([A-Z])/g, " $1")}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-900 bg-slate-50/40">
                          {typeof field.value === "object"
                            ? JSON.stringify(field.value)
                            : String(field.value || "Not Detected")}
                        </td>
                        <td className="py-3 px-4">
                          {conf !== null ? (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md ${
                                conf >= 80
                                  ? "bg-emerald-50 text-emerald-700"
                                  : conf >= 50
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {conf}%
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Fullscreen Image Preview Lightbox */}
      <Modal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        title={previewImage?.originalName || "Packaging Image"}
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center max-h-[70vh]">
            <img
              src={previewImage?.imageUrl}
              alt={previewImage?.originalName}
              className="max-h-[70vh] w-auto object-contain mx-auto"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
            <span>Format: {previewImage?.format?.toUpperCase()}</span>
            {previewImage?.size && (
              <span>Size: {(previewImage.size / 1024).toFixed(0)} KB</span>
            )}
            <a
              href={previewImage?.imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:text-indigo-700 font-semibold"
            >
              Open original file
            </a>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AssessmentDetail;
