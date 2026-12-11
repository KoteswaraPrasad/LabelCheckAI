import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import assessmentService from "../../services/assessmentService";
import imageService from "../../services/imageService";
import analysisService from "../../services/analysisService";
import extractionReviewService from "../../services/extractionReviewService";
import complianceService from "../../services/complianceService";
import {
  ArrowLeft,
  Upload,
  Sparkles,
  Trash2,
  Barcode,
  Calendar,
  AlertTriangle,
  Image as ImageIcon,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Edit3,
  ShieldCheck,
  Check,
  Info,
  FileText,
  ChevronDown,
  ChevronUp,
  Plus,
  Camera,
} from "lucide-react";
import CameraCaptureModal from "../../components/assessments/CameraCaptureModal";
import {
  normalizeExtractionDiagnostics,
  getFieldDiagnosticDetails,
  buildCorrectedFieldValue,
  formatFieldLabel,
  categorizeExtractionField,
  shouldDisplayExtractedField,
  formatExtractedDisplayValue,
  resolveFieldConfidencePercent,
  resolveOriginalFieldConfidencePercent,
  getCandidateConfidencePercent,
} from "../../utils/extractionHelpers";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import Modal from "../../components/ui/Modal";
import Input from "../../components/ui/Input";
import toast from "react-hot-toast";

const MAX_IMAGES_LIMIT = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FIELD_GROUPS = {
  identification: {
    key: "identification",
    title: "Product Identification",
    description: "Brand identity, product naming, and statutory manufacturer / packer details",
  },
  declarations: {
    key: "declarations",
    title: "Mandatory Package Declarations",
    description: "Statutory, regulatory, and consumer care declarations extracted from packaging",
  },
  additional: {
    key: "additional",
    title: "Additional Extracted Fields",
    description: "Nutritional information, storage instructions, and dynamically discovered attributes",
  },
};

const LIFECYCLE_STEPS = [
  { key: "uploaded", label: "Pack Images", statuses: ["draft", "uploaded"] },
  { key: "processing", label: "AI Extraction", statuses: ["queued", "processing"] },
  { key: "extraction_review", label: "Review & Correct", statuses: ["extraction_review"] },
  { key: "ready_for_validation", label: "Ready for Rules", statuses: ["ready_for_validation"] },
  { key: "validation_completed", label: "Compliance Verified", statuses: ["validation_completed", "manual_review"] },
];

export const AssessmentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [assessment, setAssessment] = useState(null);
  const [images, setImages] = useState([]);
  const [extraction, setExtraction] = useState(null);
  const [complianceResults, setComplianceResults] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // File Upload & Camera State
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);

  // Modal Targets
  const [previewImage, setPreviewImage] = useState(null);
  const [deletingImageId, setDeletingImageId] = useState(null);

  // AI Extraction State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showRawOcrText, setShowRawOcrText] = useState(false);

  // Field Correction Modal State
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [editUnit, setEditUnit] = useState("");
  const [editReason, setEditReason] = useState("");
  const [isSavingCorrection, setIsSavingCorrection] = useState(false);

  // Approval Modal State
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [isApproving, setIsApproving] = useState(false);

  // Compliance Check State
  const [isRunningCompliance, setIsRunningCompliance] = useState(false);
  const [complianceFilter, setComplianceFilter] = useState("all");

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

  // Fetch reviewed extraction data
  const loadExtraction = useCallback(async () => {
    try {
      const res = await extractionReviewService.getReviewedExtraction(id);
      if (res.success && res.data) {
        setExtraction(res.data);
      }
    } catch {
      // Fallback to analysis endpoint if extraction review record not yet initialized
      try {
        const fallback = await analysisService.getExtraction(id);
        if (fallback.success && fallback.data) {
          setExtraction(fallback.data);
        }
      } catch {
        setExtraction(null);
      }
    }
  }, [id]);

  // Fetch compliance results if available
  const loadComplianceResults = useCallback(async () => {
    try {
      const res = await complianceService.getComplianceResults(id);
      if (res.success && res.results) {
        setComplianceResults(res.results);
      }
    } catch {
      setComplianceResults([]);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setIsLoading(true);
      await Promise.all([loadAssessment(), loadExtraction(), loadComplianceResults()]);
      if (active) setIsLoading(false);
    };
    init();
    return () => {
      active = false;
    };
  }, [loadAssessment, loadExtraction, loadComplianceResults]);

  // Shared validation & queuing for file input and drag-and-drop
  const processIncomingFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const remainingSlots = MAX_IMAGES_LIMIT - (images.length + selectedFiles.length);
    if (remainingSlots <= 0) {
      toast.error(`Maximum of ${MAX_IMAGES_LIMIT} images allowed per assessment.`);
      return;
    }

    if (files.length > remainingSlots) {
      toast.error(`Only ${remainingSlots} image slot${remainingSlots === 1 ? "" : "s"} remaining. Extra files were skipped.`);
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

    if (validFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...validFiles]);
      setFilePreviews((prev) => [...prev, ...newPreviews]);
    }
  };

  // Handle file selection via browse input
  const handleFileSelect = (e) => {
    processIncomingFiles(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Handle drag-and-drop events
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (isUploading) return;
    const droppedFiles = e.dataTransfer?.files;
    if (droppedFiles && droppedFiles.length > 0) {
      processIncomingFiles(droppedFiles);
    }
  };

  const handleRemovePendingFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFilePreviews((prev) => {
      URL.revokeObjectURL(prev[index]?.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const uploadFilesToAssessment = async (files) => {
    if (!files?.length) return false;

    const remainingSlots = MAX_IMAGES_LIMIT - images.length;
    if (files.length > remainingSlots) {
      toast.error(`Only ${Math.max(0, remainingSlots)} image slot(s) remaining (max ${MAX_IMAGES_LIMIT}).`);
      return false;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const res = await imageService.uploadAssessmentImages(
        id,
        files,
        (progressEvent) => {
          const total = progressEvent.total || 0;
          const percentCompleted = total > 0
            ? Math.round((progressEvent.loaded * 100) / total)
            : 0;
          setUploadProgress(percentCompleted);
        }
      );

      if (res.success) {
        toast.success("Images uploaded successfully!");
        await loadAssessment();
        return true;
      }
      return false;
    } catch (err) {
      toast.error(err.message || "Failed to upload images");
      return false;
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleUploadImages = async () => {
    if (!selectedFiles.length) return;
    const ok = await uploadFilesToAssessment(selectedFiles);
    if (ok) {
      filePreviews.forEach((p) => URL.revokeObjectURL(p.url));
      setSelectedFiles([]);
      setFilePreviews([]);
    }
  };

  const handleUploadCameraCaptures = async (capturedFiles) => {
    return uploadFilesToAssessment(capturedFiles);
  };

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
        await loadAssessment();
        await loadExtraction();
      }
    } catch (err) {
      toast.error(err.message || "Failed to run image analysis");
      await Promise.all([loadAssessment(), loadExtraction()]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Open correction modal for a specific field (or reported missing field)
  const handleOpenCorrection = (field) => {
    setEditingField(field);
    setEditReason(field.editReason || "");

    if (typeof field.value === "object" && field.value !== null && !Array.isArray(field.value)) {
      if (Object.hasOwn(field.value, "value")) {
        setEditValue(field.value.value !== undefined && field.value.value !== null ? String(field.value.value) : "");
        setEditUnit(field.value.unit || "");
      } else {
        setEditValue(JSON.stringify(field.value, null, 2));
        setEditUnit("");
      }
    } else if (Array.isArray(field.value)) {
      setEditValue(JSON.stringify(field.value));
      setEditUnit("");
    } else {
      setEditValue(field.value !== null && field.value !== undefined ? String(field.value) : "");
      setEditUnit("");
    }
  };

  // Submit field correction
  const handleSaveCorrection = async () => {
    if (!editingField) return;

    const finalValue = buildCorrectedFieldValue(editingField.value, editValue, editUnit);
    if (editingField.isMissingEntry && (finalValue === null || finalValue === "")) {
      toast.error("Please enter a value for the missing field.");
      return;
    }

    setIsSavingCorrection(true);
    try {
      const trimmedReason = editReason.trim();
      const res = await extractionReviewService.updateExtractedFields(id, [
        {
          fieldName: editingField.fieldName,
          value: finalValue,
          editReason: trimmedReason,
        },
      ]);

      if (res.success) {
        toast.success(`Updated "${editingField.fieldName}" successfully!`);
        setExtraction(res.data);
        setEditingField(null);
        await loadAssessment();
      }
    } catch (err) {
      toast.error(err.message || "Failed to save correction.");
    } finally {
      setIsSavingCorrection(false);
    }
  };

  // Submit extraction approval
  const handleConfirmApproval = async () => {
    setIsApproving(true);
    try {
      const res = await extractionReviewService.approveExtraction(id, reviewNotes);
      if (res.success) {
        toast.success("Extraction approved successfully! Assessment is ready for validation.");
        setIsApprovalModalOpen(false);
        setReviewNotes("");
        await loadAssessment();
        await loadExtraction();
      }
    } catch (err) {
      toast.error(err.message || "Failed to approve extraction.");
    } finally {
      setIsApproving(false);
    }
  };

  // Run compliance check
  const handleRunComplianceCheck = async () => {
    setIsRunningCompliance(true);
    try {
      const res = await complianceService.evaluateCompliance(id);
      if (res.success) {
        toast.success("Legal Metrology compliance check completed!");
        setComplianceResults(res.results || []);
        await loadAssessment();
      }
    } catch (err) {
      toast.error(err.message || "Compliance evaluation completed or scheduled.");
      await loadAssessment();
      await loadComplianceResults();
    } finally {
      setIsRunningCompliance(false);
    }
  };

  const diagnostics = useMemo(
    () => normalizeExtractionDiagnostics(extraction),
    [extraction]
  );

  // Bucket extracted fields dynamically by category without hiding newly discovered ML fields
  const groupedFields = useMemo(() => {
    if (!extraction?.extractedFields) {
      return { identification: [], declarations: [], additional: [] };
    }

    const groups = { identification: [], declarations: [], additional: [] };

    for (const field of extraction.extractedFields) {
      if (!shouldDisplayExtractedField(field)) continue;
      const category = categorizeExtractionField(field, diagnostics);
      if (groups[category]) {
        groups[category].push(field);
      } else {
        groups.additional.push(field);
      }
    }

    return groups;
  }, [extraction, diagnostics]);

  const totalDisplayedFields =
    groupedFields.identification.length +
    groupedFields.declarations.length +
    groupedFields.additional.length;

  // Categorize compliance results
  const complianceStats = useMemo(() => {
    const stats = {
      total: complianceResults.length,
      passed: complianceResults.filter((r) => r.status === "passed"),
      needsAttention: complianceResults.filter((r) => r.status === "needs_attention"),
      manualReview: complianceResults.filter((r) => r.status === "manual_review"),
    };
    return stats;
  }, [complianceResults]);

  const filteredComplianceResults = useMemo(() => {
    if (complianceFilter === "passed") return complianceStats.passed;
    if (complianceFilter === "needs_attention") return complianceStats.needsAttention;
    if (complianceFilter === "manual_review") return complianceStats.manualReview;
    return complianceResults;
  }, [complianceFilter, complianceResults, complianceStats]);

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

  const status = assessment.assessmentStatus;
  const isEditable = ["draft", "uploaded", "failed"].includes(status);
  const canAnalyze =
    images.length > 0 &&
    ["draft", "uploaded", "failed", "extraction_review"].includes(status);
  const isReviewPhase = status === "extraction_review";
  const isReadyForValidation = status === "ready_for_validation";
  const isValidationCompleted = status === "validation_completed";
  const isManualReview = status === "manual_review";
  const canRunCompliance = ["ready_for_validation", "validation_completed", "manual_review"].includes(status);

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
            <Badge variant={status}>
              {status?.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>

        {/* Dynamic Lifecycle Action Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          {canAnalyze && (
            <Button
              variant={isReviewPhase ? "outline" : "primary"}
              icon={isReviewPhase ? RefreshCw : Sparkles}
              onClick={handleTriggerAnalysis}
              isLoading={isAnalyzing}
            >
              {isReviewPhase ? "Re-run AI Extraction" : "Run AI Label Extraction"}
            </Button>
          )}

          {isReviewPhase && (
            <Button
              variant="primary"
              icon={CheckCircle2}
              onClick={() => setIsApprovalModalOpen(true)}
              disabled={isAnalyzing || !extraction || extraction.processingStatus !== "completed"}
            >
              Approve Extraction
            </Button>
          )}

          {canRunCompliance && (
            <Button
              variant="primary"
              icon={ShieldCheck}
              onClick={handleRunComplianceCheck}
              isLoading={isRunningCompliance}
            >
              {isReadyForValidation ? "Run Compliance Check" : "Re-run Compliance Check"}
            </Button>
          )}

          {["validation_completed", "manual_review"].includes(status) && (
            <Button
              variant="outline"
              icon={FileText}
              onClick={() => navigate(`/assessments/${assessment._id}/report`)}
            >
              View Report
            </Button>
          )}
        </div>
      </div>

      {/* Lifecycle Progress Stepper */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LIFECYCLE_STEPS.map((step, idx) => {
            const isCurrent = step.statuses.includes(status);
            const stepOrder = LIFECYCLE_STEPS.findIndex((s) => s.statuses.includes(status));
            const isCompleted = stepOrder > idx || isValidationCompleted;
            const isManualReviewStep = isCurrent && isManualReview && step.key === "validation_completed";
            const stepLabel = isManualReviewStep ? "Manual Review Required" : step.label;

            return (
              <div
                key={step.key}
                className={`flex items-center gap-2.5 p-2 rounded-xl text-xs font-semibold transition-all ${
                  isManualReviewStep
                    ? "bg-amber-50 text-amber-900 border border-amber-300"
                    : isCurrent
                      ? "bg-teal-50 text-teal-800 border border-teal-300"
                      : isCompleted
                        ? "text-emerald-700 bg-emerald-50/50"
                        : "text-slate-400 bg-slate-50"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    isManualReviewStep
                      ? "bg-amber-600 text-white"
                      : isCurrent
                        ? "bg-teal-700 text-white"
                        : isCompleted
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {isManualReviewStep ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : isCompleted ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    idx + 1
                  )}
                </div>
                <span className="truncate" title={stepLabel}>{stepLabel}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Associated Product Overview Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider block">
              Associated Product
            </span>
            <Link
              to={`/products/${assessment.product?._id}`}
              className="text-lg font-bold text-slate-900 hover:text-teal-700 transition-colors inline-flex items-center gap-1.5 mt-0.5"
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

      {/* Packaging Images Section */}
      <Card>
        <CardHeader
          title={`Packaging Images (${images.length} / ${MAX_IMAGES_LIMIT})`}
          subtitle="Pack photos examined for statutory Legal Metrology declarations"
          action={
            images.length < MAX_IMAGES_LIMIT && isEditable ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={Upload}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  Upload Images
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={Camera}
                  onClick={() => setIsCameraModalOpen(true)}
                  disabled={isUploading || images.length + selectedFiles.length >= MAX_IMAGES_LIMIT}
                >
                  Capture from Camera
                </Button>
              </div>
            ) : null
          }
        />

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
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-150 group ${
                isDragging
                  ? "border-teal-600 bg-teal-50/60 ring-4 ring-teal-500/10"
                  : "border-slate-300 hover:border-teal-500 hover:bg-teal-50/20"
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-3 transition-transform ${
                  isDragging ? "scale-110 bg-teal-100" : "group-hover:scale-110"
                }`}
              >
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {isDragging
                  ? "Drop label images here to add to upload queue"
                  : "Click to browse or drag and drop label images"}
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
              <span className="text-xs text-slate-500">Will be uploaded to Cloudinary</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {filePreviews.map((preview, idx) => (
                <div
                  key={idx}
                  className="relative group rounded-xl overflow-hidden border border-slate-300 bg-white shadow-2xs aspect-square"
                >
                  <img src={preview.url} alt={preview.name} className="w-full h-full object-cover" />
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
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-1.5 bg-slate-950/70 text-white text-[10px] truncate">
                    {preview.name}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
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
                Clear All
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Upload}
                onClick={handleUploadImages}
                isLoading={isUploading}
              >
                {isUploading ? `Uploading ${uploadProgress}%` : "Confirm Upload"}
              </Button>
            </div>
          </div>
        )}

        {/* Existing Uploaded Images */}
        <div className="mt-6">
          {images.length === 0 ? (
            <p className="text-xs text-slate-400 italic text-center py-4">
              No images uploaded yet. Upload packaging photos to begin AI extraction.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {images.map((img) => (
                <div
                  key={img._id}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shadow-2xs aspect-square"
                >
                  <img
                    src={img.imageUrl}
                    alt={img.originalName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                    <button
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="p-2 rounded-lg bg-white/90 text-slate-800 hover:bg-white transition-colors"
                      title="Preview Image"
                    >
                      <ImageIcon className="w-4 h-4" />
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
                  <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-slate-950/80 to-transparent text-white">
                    <p className="text-[11px] font-medium truncate">{img.originalName || "Image"}</p>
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

      {/* Extraction Review & Field Correction Workspace */}
      {extraction && (
        <Card>
          <CardHeader
            title="AI Extraction Review & Corrections"
            subtitle={`Model: ${extraction.modelVersion || "Flask ML Model 1"} • Status: ${extraction.processingStatus}`}
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={loadExtraction}
                >
                  Refresh Data
                </Button>
                {isReviewPhase && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CheckCircle2}
                    onClick={() => setIsApprovalModalOpen(true)}
                    disabled={isAnalyzing || extraction.processingStatus !== "completed"}
                  >
                    Approve Extraction
                  </Button>
                )}
              </div>
            }
          />

          {extraction.processingStatus === "failed" && (
            <div className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Extraction Processing Failed</p>
                  <p className="mt-0.5 text-rose-800">
                    {extraction.errorMessage || "The ML service could not process the submitted packaging images. Replace rejected or unreadable images above and retry extraction."}
                  </p>
                </div>
              </div>
              {diagnostics.perImageFailures.length > 0 && (
                <ul className="list-disc list-inside pl-6 space-y-1 text-rose-800">
                  {diagnostics.perImageFailures.map((item, idx) => (
                    <li key={idx}>
                      <strong>{item.filename}</strong> ({item.stage}): {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {diagnostics.manualReviewRequired && extraction.processingStatus === "completed" && (
            <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Manual Review Required by ML Service:</span>{" "}
                <span>
                  Inspect missing, low-quality, or conflicting declarations carefully before approving for compliance validation.
                </span>
              </div>
            </div>
          )}

          {(diagnostics.averageConfidencePercent !== null || diagnostics.method || diagnostics.conflictingFields.length > 0 || diagnostics.extractedText) && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {diagnostics.averageConfidencePercent !== null && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-semibold">
                    Overall Average OCR Confidence:
                    <strong className="text-teal-700 font-mono">
                      {diagnostics.averageConfidencePercent}%
                    </strong>
                  </span>
                )}
                {diagnostics.method && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                    OCR Method: <strong className="font-mono">{diagnostics.method}</strong>
                  </span>
                )}
                {diagnostics.conflictingFields.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Conflicting Fields: {diagnostics.conflictingFields.map(formatFieldLabel).join(", ")}
                  </span>
                )}
                {diagnostics.extractedText && (
                  <button
                    type="button"
                    onClick={() => setShowRawOcrText((prev) => !prev)}
                    className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 font-semibold transition-colors"
                  >
                    {showRawOcrText ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Hide Raw OCR Text</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Show Raw OCR Text</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {showRawOcrText && diagnostics.extractedText && (
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono whitespace-pre-wrap break-words max-h-60 overflow-y-auto">
                  {diagnostics.extractedText}
                </pre>
              )}
            </div>
          )}

          {diagnostics.missingFields.length > 0 && (
            <div className="mt-4 p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-900">
                  Missing Fields Reported by ML Service ({diagnostics.missingFields.length})
                </h4>
                <span className="text-[11px] text-amber-700">
                  Add verified values directly from packaging inspection
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {diagnostics.missingFields.map((missing) => (
                  <div
                    key={missing.rawName}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                      missing.isResolved
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-white border-amber-200 text-slate-800"
                    }`}
                  >
                    <span className="font-semibold">{missing.label}</span>
                    {missing.isResolved ? (
                      <span className="text-[10px] font-bold uppercase text-emerald-700">
                        Added
                      </span>
                    ) : isReviewPhase ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenCorrection({
                            fieldName: missing.fieldName,
                            value: null,
                            isMissingEntry: true,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900"
                      >
                        <Plus className="w-3 h-3" /> Add Value
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-amber-700">Missing</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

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

          {isReviewPhase && (
            <div className="mt-4 p-3.5 rounded-xl bg-teal-50/80 border border-teal-200/80 text-teal-900 text-xs flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-teal-700 shrink-0" />
                <span>
                  <strong>Review Mode Active:</strong> You can edit any field to correct OCR inaccuracies before approving for compliance evaluation.
                </span>
              </div>
              <span className="text-[11px] font-semibold text-teal-800 uppercase tracking-wide shrink-0">
                Stage: Extraction Review
              </span>
            </div>
          )}

          {/* Sectional Fields Grouping */}
          <div className="mt-6 space-y-6">
            {totalDisplayedFields === 0 && (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 text-center text-xs text-slate-600">
                No verified field values were extracted automatically. Review the raw OCR text or add missing declarations above.
              </div>
            )}
            {Object.keys(FIELD_GROUPS).map((groupKey) => {
              const groupDef = FIELD_GROUPS[groupKey];
              const fields = groupedFields[groupKey] || [];

              if (fields.length === 0) return null;

              return (
                <div key={groupKey} className="border border-slate-200/80 rounded-2xl overflow-hidden bg-white">
                  <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800">{groupDef.title}</h3>
                      <p className="text-[11px] text-slate-500">{groupDef.description}</p>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700">
                      {fields.length} {fields.length === 1 ? "field" : "fields"}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {fields.map((field, idx) => {
                      const isFieldCorrected = Boolean(field.isCorrected);
                      const fieldDiag = getFieldDiagnosticDetails(field, diagnostics);
                      const conf = resolveFieldConfidencePercent(field, diagnostics);
                      const originalConf = resolveOriginalFieldConfidencePercent(field);

                      return (
                        <div
                          key={idx}
                          className="p-4 hover:bg-slate-50/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          {/* Field Identification & Status Tag */}
                          <div className="min-w-0 md:w-1/3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-800">
                                {formatFieldLabel(field.fieldName)}
                              </span>

                              {isFieldCorrected ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/60">
                                  <Edit3 className="w-2.5 h-2.5" /> Corrected
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                  OCR Detected
                                </span>
                              )}

                              {fieldDiag.isConflicting && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                  <AlertTriangle className="w-2.5 h-2.5" /> Conflict
                                </span>
                              )}

                              {!isFieldCorrected && !fieldDiag.isConflicting && fieldDiag.needsReview && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50/70 text-amber-800 border border-amber-200/70">
                                  Needs Review
                                </span>
                              )}
                            </div>

                            {fieldDiag.sourceImageName && (
                              <p className="text-[10px] text-slate-500 mt-1 inline-flex items-center gap-1">
                                <ImageIcon className="w-3 h-3 text-slate-400" />
                                <span>Source: {fieldDiag.sourceImageName}</span>
                              </p>
                            )}

                            {field.editReason && (
                              <p className="text-[11px] text-teal-800 mt-1 italic">
                                Note: {field.editReason}
                              </p>
                            )}
                          </div>

                          {/* Current Value, Candidates & Diff Preview */}
                          <div className="flex-1 min-w-0">
                            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/60 font-mono text-xs text-slate-900 break-words">
                              {(() => {
                                const formatted = formatExtractedDisplayValue(field.value);
                                if (formatted !== null) return formatted;
                                if (fieldDiag.isConflicting || fieldDiag.candidates.length > 0) {
                                  return (
                                    <span className="text-amber-700 italic">
                                      Unresolved conflict — review candidates below or click Edit
                                    </span>
                                  );
                                }
                                return <span className="text-slate-400 italic">Not Detected / Empty</span>;
                              })()}
                            </div>

                            {fieldDiag.candidates.length > 0 && (
                              <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[10px] text-slate-500">
                                <span className="font-semibold">Candidates:</span>
                                {fieldDiag.candidates.map((cand, cIdx) => {
                                  const isObj = typeof cand === "object" && cand !== null;
                                  const displayVal = isObj
                                    ? cand.value ?? cand.normalizedValue ?? cand.originalText ?? JSON.stringify(cand)
                                    : String(cand);
                                  const candConfPct = getCandidateConfidencePercent(cand);
                                  const candConf = candConfPct !== null ? `${candConfPct}%` : null;
                                  const candSrc = isObj ? cand.sourceImage : null;
                                  const candTitle = isObj && cand.originalText
                                    ? `OCR: ${cand.originalText}${candSrc ? ` (${candSrc})` : ""}`
                                    : undefined;

                                  return (
                                    <span
                                      key={cIdx}
                                      title={candTitle}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-slate-700"
                                    >
                                      {typeof displayVal === "object" ? JSON.stringify(displayVal) : String(displayVal)}
                                      {(candSrc || candConf) && (
                                        <span className="ml-1 text-[9px] font-sans text-slate-500">
                                          ({[candSrc, candConf].filter(Boolean).join(" • ")})
                                        </span>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            {isFieldCorrected && (
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[10px] text-slate-400">
                                <span>Original OCR:</span>
                                <span className="line-through font-mono">
                                  {field.originalValue === null || field.originalValue === undefined
                                    ? "None (missing field)"
                                    : typeof field.originalValue === "object"
                                    ? JSON.stringify(field.originalValue)
                                    : String(field.originalValue || "Empty")}
                                </span>
                                {originalConf !== null && (
                                  <span className="text-slate-400">
                                    (Original ML Confidence: {originalConf}%)
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Confidence Score & Action */}
                          <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                            <div>
                              {isFieldCorrected ? (
                                <span
                                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200/60"
                                  title="Manually verified/corrected value (does not inherit prior ML confidence)"
                                >
                                  Manual Correction
                                </span>
                              ) : conf !== null ? (
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg ${conf >= 80
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                                    : conf >= 50
                                      ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                                      : "bg-rose-50 text-rose-700 border border-rose-200/60"
                                    }`}
                                  title={`Field Confidence: ${conf}%`}
                                >
                                  Confidence: {conf}%
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">Confidence unavailable</span>
                              )}
                            </div>

                            {isReviewPhase && (
                              <Button
                                variant="outline"
                                size="sm"
                                icon={Edit3}
                                onClick={() => handleOpenCorrection(field)}
                              >
                                Edit
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Compliance Results Section */}
      {(canRunCompliance || complianceResults.length > 0) && (
        <Card>
          <CardHeader
            title="Legal Metrology Compliance Evaluation"
            subtitle="Verification results based on the Legal Metrology (Packaged Commodities) Rules, 2011"
            action={
              <div className="flex items-center gap-2">
                {complianceResults.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={FileText}
                    onClick={() => navigate(`/assessments/${assessment._id}/report`)}
                  >
                    View Official Report
                  </Button>
                )}
                {canRunCompliance && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={ShieldCheck}
                    onClick={handleRunComplianceCheck}
                    isLoading={isRunningCompliance}
                  >
                    {isReadyForValidation ? "Run Compliance Check" : "Re-run Compliance Check"}
                  </Button>
                )}
              </div>
            }
          />

          {/* Compliance KPI Metric Summary */}
          {complianceResults.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Total Rules Checked
                </span>
                <span className="text-xl font-bold text-slate-900 mt-1 block">
                  {complianceStats.total}
                </span>
              </div>

              <div
                onClick={() => setComplianceFilter("passed")}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${complianceFilter === "passed"
                  ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400/20"
                  : "bg-emerald-50/50 border-emerald-100 hover:bg-emerald-50"
                  }`}
              >
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                </span>
                <span className="text-xl font-bold text-emerald-800 mt-1 block">
                  {complianceStats.passed.length}
                </span>
              </div>

              <div
                onClick={() => setComplianceFilter("needs_attention")}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${complianceFilter === "needs_attention"
                  ? "bg-rose-50 border-rose-300 ring-2 ring-rose-400/20"
                  : "bg-rose-50/50 border-rose-100 hover:bg-rose-50"
                  }`}
              >
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Needs Attention
                </span>
                <span className="text-xl font-bold text-rose-800 mt-1 block">
                  {complianceStats.needsAttention.length}
                </span>
              </div>

              <div
                onClick={() => setComplianceFilter("manual_review")}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${complianceFilter === "manual_review"
                  ? "bg-amber-50 border-amber-300 ring-2 ring-amber-400/20"
                  : "bg-amber-50/50 border-amber-100 hover:bg-amber-50"
                  }`}
              >
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5" /> Manual Review
                </span>
                <span className="text-xl font-bold text-amber-900 mt-1 block">
                  {complianceStats.manualReview.length}
                </span>
              </div>
            </div>
          )}

          {/* Compliance Results Feed */}
          <div className="mt-6 space-y-4">
            {complianceResults.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {isReadyForValidation
                    ? "Extraction approved! Click 'Run Compliance Check' to verify against Legal Metrology rules."
                    : canRunCompliance
                      ? "No compliance findings recorded yet. Click 'Re-run Compliance Check' to evaluate against active Legal Metrology rules."
                      : "Compliance evaluation will become available once the extraction is reviewed and approved."}
                </p>
                {canRunCompliance && (
                  <Button
                    variant="primary"
                    icon={ShieldCheck}
                    onClick={handleRunComplianceCheck}
                    isLoading={isRunningCompliance}
                  >
                    {isReadyForValidation ? "Run Compliance Check" : "Re-run Compliance Check"}
                  </Button>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {complianceFilter === "all"
                      ? "All Evaluated Findings"
                      : `Filtered Findings: ${complianceFilter.replace(/_/g, " ")}`}
                  </span>
                  {complianceFilter !== "all" && (
                    <button
                      onClick={() => setComplianceFilter("all")}
                      className="text-xs text-teal-700 hover:text-teal-900 font-semibold"
                    >
                      Clear Filter
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {filteredComplianceResults.map((result, idx) => {
                    const statusBadgeClass =
                      result.status === "passed"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : result.status === "needs_attention"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-800 border-amber-200";

                    const statusIcon =
                      result.status === "passed" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : result.status === "needs_attention" ? (
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      );

                    return (
                      <div
                        key={idx}
                        className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-slate-300 transition-colors shadow-2xs space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {statusIcon}
                            <h4 className="text-sm font-bold text-slate-900">
                              {result.ruleSnapshot?.title || result.rule?.title || "Legal Requirement"}
                            </h4>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${statusBadgeClass}`}
                            >
                              {result.status?.replace(/_/g, " ")}
                            </span>
                            <span className="text-[11px] font-medium text-slate-400">
                              {result.ruleSnapshot?.ruleCode || result.rule?.ruleCode}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Finding:</strong> {result.finding}
                        </p>

                        {result.evidence && (
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/60 font-mono text-[11px] text-slate-800">
                            <strong>Captured Evidence:</strong> {result.evidence}
                          </div>
                        )}

                        {result.recommendation && (
                          <div className="text-xs text-slate-600 flex items-start gap-1.5 pt-1">
                            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <span>
                              <strong>Recommendation:</strong> {result.recommendation}
                            </span>
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            Reference:{" "}
                            <strong>
                              {result.ruleSnapshot?.legalReference || result.rule?.legalReference || "Legal Metrology Act"}
                            </strong>
                          </span>
                          <span>
                            Severity:{" "}
                            <span className="capitalize font-semibold text-slate-600">
                              {result.ruleSnapshot?.severity || result.rule?.severity || "Mandatory"}
                            </span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Field Correction Modal */}
      <Modal
        isOpen={Boolean(editingField)}
        onClose={() => !isSavingCorrection && setEditingField(null)}
        title={
          editingField?.isMissingEntry
            ? `Add Missing Declaration: ${formatFieldLabel(editingField?.fieldName)}`
            : `Correct Declaration: ${formatFieldLabel(editingField?.fieldName)}`
        }
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            {editingField?.isMissingEntry
              ? "Enter the verified declaration value observed on the product packaging. It will be saved with your reviewer audit trail."
              : "Override OCR detections with verified physical label values. The original detection and structured metadata will be preserved for audit history."}
          </p>

          {editingField?.value &&
            typeof editingField.value === "object" &&
            !Array.isArray(editingField.value) &&
            Object.keys(editingField.value).filter((k) => k !== "value" && k !== "unit").length > 0 && (
              <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-[11px] text-teal-800">
                Preserved structured attributes:{" "}
                <span className="font-mono font-semibold">
                  {Object.entries(editingField.value)
                    .filter(([k]) => k !== "value" && k !== "unit")
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(", ")}
                </span>
              </div>
            )}

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Corrected Value <span className="text-rose-500">*</span>
            </label>
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              placeholder="Enter verified label value"
              disabled={isSavingCorrection}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Measurement Unit (Optional)
            </label>
            <Input
              value={editUnit}
              onChange={(e) => setEditUnit(e.target.value)}
              placeholder="e.g. g, kg, ml, l, pcs"
              disabled={isSavingCorrection}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Correction Reason (Optional, max 500 chars)
            </label>
            <textarea
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="e.g. OCR misread packaging text due to reflective foil glare"
              className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700"
              disabled={isSavingCorrection}
            />
            <span className="text-[10px] text-slate-400 block text-right mt-0.5">
              {editReason.length} / 500
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <span className="font-semibold text-slate-700 block">Original OCR Evidence:</span>
            <p className="font-mono text-[11px] text-slate-600 break-all">
              {editingField?.originalValue !== undefined && editingField?.originalValue !== null
                ? JSON.stringify(editingField.originalValue)
                : typeof editingField?.value === "object"
                  ? JSON.stringify(editingField?.value)
                  : String(editingField?.value || "Not Detected")}
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditingField(null)}
              disabled={isSavingCorrection}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Check}
              onClick={handleSaveCorrection}
              isLoading={isSavingCorrection}
            >
              Save Correction
            </Button>
          </div>
        </div>
      </Modal>

      {/* Extraction Approval Confirmation Modal */}
      <Modal
        isOpen={isApprovalModalOpen}
        onClose={() => !isApproving && setIsApprovalModalOpen(false)}
        title="Confirm Extraction Approval"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Approving this extraction confirms that the declarations on the packaging photos have been verified. This action will lock the extraction review and advance the assessment to <strong>Ready for Validation</strong>.
          </p>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Reviewer Notes (Optional, max 1000 chars)
            </label>
            <textarea
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="e.g. All mandatory declarations inspected and verified against physical sample."
              className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-700"
              disabled={isApproving}
            />
            <span className="text-[10px] text-slate-400 block text-right mt-0.5">
              {reviewNotes.length} / 1000
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsApprovalModalOpen(false)}
              disabled={isApproving}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={CheckCircle2}
              onClick={handleConfirmApproval}
              isLoading={isApproving}
            >
              Confirm & Approve
            </Button>
          </div>
        </div>
      </Modal>

      {/* Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        remainingSlots={Math.max(0, MAX_IMAGES_LIMIT - (images.length + selectedFiles.length))}
        maxFileSizeBytes={MAX_FILE_SIZE_BYTES}
        onUploadCaptured={handleUploadCameraCaptures}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
      />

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
            {previewImage?.size && <span>Size: {(previewImage.size / 1024).toFixed(0)} KB</span>}
            <a
              href={previewImage?.imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:text-teal-800 font-semibold"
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
