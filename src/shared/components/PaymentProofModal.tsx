"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, FileText, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";
import { fetchWithAuth } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";

export interface PaymentProofInfo {
  fileName?: string | null;
  mimeType?: string | null;
  size?: number | null;
  uploadedAt?: string | null;
}

interface PaymentProofModalProps {
  open: boolean;
  onClose: () => void;
  proofUrl: string | null;
  proof: PaymentProofInfo | null | undefined;
  title?: string;
}

const formatSize = (size?: number | null) => {
  if (!size) return "";
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
};

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

export function PaymentProofModal({
  open,
  onClose,
  proofUrl,
  proof,
  title,
}: PaymentProofModalProps) {
  const { locale, t } = useI18n();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>("");
  const [pdfPages, setPdfPages] = useState<string[]>([]);
  const [pdfFallback, setPdfFallback] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveMime = (resolvedMime || proof?.mimeType || "").toLowerCase();
  const lowerName = (proof?.fileName || "").toLowerCase();
  const isPdf = effectiveMime.includes("pdf") || lowerName.endsWith(".pdf");
  const isImage =
    !isPdf &&
    (effectiveMime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(lowerName));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !proofUrl) return;

    let cancelled = false;
    let createdUrl: string | null = null;

    const loadProof = async () => {
      setLoading(true);
      setError(null);
      setPdfPages([]);
      setPdfFallback(false);
      setZoom(1);

      try {
        const response = await fetchWithAuth(proofUrl);
        if (!response.ok) {
          throw new Error(t("proof.error"));
        }

        const headerMime = (response.headers.get("content-type") || "").split(";")[0]?.trim() || "";
        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        const mime =
          headerMime && headerMime !== "application/octet-stream"
            ? headerMime
            : proof?.mimeType || "application/octet-stream";

        setResolvedMime(mime);

        const blob = new Blob([buffer], { type: mime });
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);

        const looksLikePdf =
          mime.toLowerCase().includes("pdf") ||
          (proof?.fileName || "").toLowerCase().endsWith(".pdf");

        if (looksLikePdf) {
          try {
            const pdfjsLib = await import("pdfjs-dist");
            if (cancelled) return;

            pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

            const loadingTask = pdfjsLib.getDocument({
              data: new Uint8Array(buffer),
            });
            const pdfDoc = await loadingTask.promise;
            if (cancelled) {
              await loadingTask.destroy();
              return;
            }

            const renderedPages: string[] = [];
            for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
              if (cancelled) break;
              const page = await pdfDoc.getPage(pageNumber);
              const viewport = page.getViewport({ scale: 2 });
              const canvas = document.createElement("canvas");
              const context = canvas.getContext("2d");
              if (!context) continue;

              canvas.width = Math.floor(viewport.width);
              canvas.height = Math.floor(viewport.height);

              await page.render({
                canvas,
                canvasContext: context,
                viewport,
              }).promise;

              renderedPages.push(canvas.toDataURL("image/png"));
            }

            await pdfDoc.cleanup();
            await loadingTask.destroy();
            if (!cancelled) {
              if (renderedPages.length > 0) {
                setPdfPages(renderedPages);
              } else {
                setPdfFallback(true);
              }
            }
          } catch (pdfErr) {
            console.warn("[PaymentProofModal] PDF canvas render fallback:", pdfErr);
            if (!cancelled) {
              setPdfFallback(true);
            }
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t("proof.error"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadProof();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      setObjectUrl(null);
      setPdfPages([]);
      setPdfFallback(false);
    };
  }, [open, proofUrl, proof?.fileName, proof?.mimeType, t]);

  const uploadedAt = proof?.uploadedAt
    ? new Date(proof.uploadedAt).toLocaleString(locale === "es" ? "es-AR" : "en-US")
    : null;

  if (!open || typeof document === "undefined") return null;

  const showZoomControls = !loading && !error && (isImage || (isPdf && pdfPages.length > 0));

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0 bg-black/80" onClick={onClose} aria-hidden="true" />
      <div
        className="relative z-10 flex h-full max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141124] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-white">
              {title || t("proof.title")}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#9e98b6]">
              {proof?.fileName || t("proof.title")} {formatSize(proof?.size)}
              {uploadedAt ? ` · ${uploadedAt}` : ""}
              {pdfPages.length > 1 ? ` · ${pdfPages.length} pág.` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {showZoomControls && (
              <div className="hidden sm:flex items-center gap-1 rounded-md border border-white/10 bg-[#1c1833] px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
                  disabled={zoom <= MIN_ZOOM}
                  className="rounded p-1.5 text-[#c2bdd6] hover:text-white disabled:opacity-40 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="min-w-[44px] text-center text-[11px] font-semibold text-[#c2bdd6] hover:text-white tabular-nums cursor-pointer"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
                  disabled={zoom >= MAX_ZOOM}
                  className="rounded p-1.5 text-[#c2bdd6] hover:text-white disabled:opacity-40 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn size={15} />
                </button>
              </div>
            )}

            {objectUrl && (
              <a
                href={objectUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-white/10 bg-[#1c1833] p-2 text-[#c2bdd6] hover:text-white transition-colors"
                title={t("proof.openNewTab")}
              >
                <ExternalLink size={16} />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/10 bg-[#1c1833] p-2 text-[#c2bdd6] hover:text-white transition-colors cursor-pointer"
              aria-label={t("common.close")}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#0b0914] p-4 sm:p-6 custom-scrollbar">
          {loading && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#9e98b6]">
              <Loader2 size={16} className="animate-spin text-accent" />
              {t("proof.loading")}
            </div>
          )}

          {error && <p className="text-sm font-medium text-rose-300">{error}</p>}

          {!loading && !error && objectUrl && isImage && (
            <div className="flex min-h-full w-full items-center justify-center">
              <img
                src={objectUrl}
                alt={proof?.fileName || t("proof.title")}
                style={zoom !== 1 ? { width: `${zoom * 100}%` } : undefined}
                className={`rounded-lg object-contain transition-[width] duration-150 ${
                  zoom > 1 ? "max-w-none" : "max-h-full max-w-full"
                }`}
              />
            </div>
          )}

          {!loading && !error && isPdf && pdfPages.length > 0 && (
            <div className="flex h-full w-full flex-col items-center gap-4 overflow-auto py-1 custom-scrollbar">
              {pdfPages.map((pageDataUrl, idx) => (
                <img
                  key={idx}
                  src={pageDataUrl}
                  alt={`${proof?.fileName || t("proof.title")} - ${idx + 1}`}
                  style={zoom !== 1 ? { width: `${Math.round(zoom * 768)}px` } : undefined}
                  className={`rounded-lg border border-white/10 bg-white shadow-lg transition-[width] duration-150 ${
                    zoom > 1 ? "max-w-none" : "w-full max-w-3xl"
                  }`}
                />
              ))}
            </div>
          )}

          {!loading && !error && objectUrl && isPdf && pdfFallback && (
            <iframe
              src={`${objectUrl}#toolbar=0&navpanes=0`}
              title={proof?.fileName || t("proof.openPdf")}
              className="h-full w-full rounded-lg bg-white"
            />
          )}

          {!loading && !error && objectUrl && !isImage && !isPdf && (
            <div className="text-center text-[#9e98b6]">
              <FileText className="mx-auto mb-3" size={34} />
              <p className="text-sm font-medium">{t("proof.openInNewTab")}</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
