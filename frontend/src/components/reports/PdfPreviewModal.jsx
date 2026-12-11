import { Download, ExternalLink, FileText } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";

export const PdfPreviewModal = ({
  isOpen,
  onClose,
  pdfUrl,
  filename,
  title = "Compliance Report PDF Preview",
}) => {
  const handleTriggerDownload = () => {
    if (!pdfUrl) return;
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = filename || "LabelCheckAI_Report.pdf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={filename || "Official Legal Metrology Assessment PDF"}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {pdfUrl ? (
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-[70vh]">
            <iframe
              src={pdfUrl}
              title={filename || "Assessment PDF Report"}
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div className="h-[50vh] rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
            <FileText className="w-8 h-8 text-slate-400" />
            <span>PDF preview is currently unavailable.</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 truncate max-w-md">
            File: <strong className="font-mono text-slate-700">{filename || "report.pdf"}</strong>
          </span>

          <div className="flex items-center gap-2.5">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in New Tab</span>
              </a>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={handleTriggerDownload}
              disabled={!pdfUrl}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default PdfPreviewModal;
