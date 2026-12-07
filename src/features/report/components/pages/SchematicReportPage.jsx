import React, { useMemo } from "react";
import {
  Edit3,
  CheckCircle2,
  Pencil,
  Loader2,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { validateSvg } from "../../../calculations/utils/schematicValidator";

/**
 * SchematicReportPage
 * Displays the schematic vector drawing on Page 2 (仕様略図) of the calculation report.
 * Provides a screen-only "Edit Schematic" button that triggers SVG-Edit in a modal.
 */
export function SchematicReportPage({
  svg,
  calculationNumber = "",
  pageNumber = 2,
  sectionNumber = 2,
  onEdit,
  onRegenerate,
  isEdited = false,
  isGenerating = false,
  isSupported = true,
  unsupportedMessage = null,
}) {
  // Validate and parse SVG
  const sanitizedSvgContent = useMemo(() => {
    if (!svg || typeof svg !== "string" || !svg.includes("<svg")) return null;
    try {
      let clean = svg;
      try {
        clean = validateSvg(svg);
      } catch (vErr) {
        // Fallback for pre-existing SVGs with DOCTYPE/XML declaration
        clean = svg
          .replace(/<\?xml[^>]*\?>/gi, "")
          .replace(/<!DOCTYPE[^>]*>/gi, "")
          .trim();
      }
      const doc = new DOMParser().parseFromString(clean, "image/svg+xml");
      const root = doc.documentElement;
      if (doc.querySelector("parsererror") || root.localName !== "svg") {
        return null;
      }

      // Ensure hover title is in English
      const titleElem = root.querySelector("title");
      if (titleElem) {
        titleElem.textContent = "A4 Pole Schematic";
      } else {
        const newTitle = doc.createElementNS(
          "http://www.w3.org/2000/svg",
          "title",
        );
        newTitle.textContent = "A4 Pole Schematic";
        root.insertBefore(newTitle, root.firstChild);
      }

      // Remove unwanted title text lines if present in existing/cached SVGs
      const textElements = root.querySelectorAll("text");
      textElements.forEach((el) => {
        const text = el.textContent || "";
        if (
          text.includes("Pole with Parametric Dimensions") ||
          text.includes("Model units: mm | A4 portrait")
        ) {
          el.remove();
        }
      });

      // Ensure proper scaling within the printable box
      root.setAttribute("width", "100%");
      root.setAttribute("height", "100%");
      root.setAttribute(
        "style",
        "max-height: 245mm; max-width: 100%; margin: 0 auto; display: block;",
      );
      return new XMLSerializer().serializeToString(root);
    } catch (err) {
      console.error("[SchematicReportPage] Failed to parse SVG:", err);
      return null;
    }
  }, [svg]);

  if (!svg && !isGenerating && isSupported) {
    return null;
  }

  return (
    <>
      {/* Toolbar (SCREEN ONLY - HIDDEN ON PRINT), aligned to the A4 page width */}
      <div className="print:hidden w-[210mm] max-w-full mx-auto mt-6 mb-3 flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 min-w-0">
          {!isSupported ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/80">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              Notice: 4+ Segments
            </span>
          ) : isGenerating ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/80 animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
              Updating drawing...
            </span>
          ) : isEdited ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/80">
              <Pencil className="w-3 h-3 text-amber-600 shrink-0" />
              Manually Edited
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Auto-generated
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isSupported && isEdited && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-white text-[#0d3b66] hover:bg-slate-50 border border-slate-300 hover:border-slate-400 rounded shadow-xs hover:shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Reset diagram to standard calculated schematic (discard manual edits)"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0d3b66] shrink-0" />
              <span>Reset to Default</span>
            </button>
          )}

          {isSupported && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              disabled={isGenerating}
              className="group inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold text-white bg-gradient-to-r from-[#0d3b66] to-[#1e5a8a] hover:from-[#0b3156] hover:to-[#17466c] border border-[#092644] rounded shadow-sm hover:shadow-md active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#3399cc]/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Edit text, dimensions, or lines on the schematic"
            >
              <div className="flex items-center justify-center w-5 h-5 rounded-sm bg-white/20 text-cyan-200 group-hover:bg-white/30 group-hover:scale-110 transition-all">
                <Edit3 className="w-3.5 h-3.5" />
              </div>
              <span className="tracking-wide">Edit Schematic</span>
            </button>
          )}
        </div>
      </div>

      <div className="page-preview relative mb-6 print:mb-0">
        {/* A4 Page Container */}
        <div className="page-a4 flex flex-col justify-between">
          {/* Page Header */}
          <div className="page-header shrink-0">
            No. {calculationNumber} P-{pageNumber}
          </div>

          {/* Subtitle: 仕様略図 */}
          <div className="page1-content shrink-0">
            <h2 className="page1-title">
              <span className="page1-number">{sectionNumber ?? 2}.</span>
              <span className="page1-text tracking-[0.05em] jp">仕様略図</span>
            </h2>
          </div>

          {/* Page Content: SVG Schematic */}
          <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden py-1 schematic-svg-container">
            {!isSupported ? (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mb-3">
                  <AlertCircle className="w-6 h-6 text-amber-600" />
                </div>
                <h3 className="text-sm font-semibold text-slate-800 mb-1.5">
                  Schematic Drawing Unavailable
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {unsupportedMessage ||
                    "The structural schematic drawing engine currently supports configurations up to 3 pole segments. Full schematic visualization for 4+ segments will be supported in an upcoming update."}
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  All structural calculations and engineering checks above
                  remain fully computed and verified.
                </p>
              </div>
            ) : isGenerating && !sanitizedSvgContent && !svg ? (
              <div className="print:hidden flex flex-col items-center justify-center p-8 text-center">
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center mb-3 shadow-xs">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0d3b66]" />
                </div>
                <p className="text-sm font-semibold text-gray-800 font-sans">
                  Generating schematic drawing...
                </p>
                <p className="text-sm text-gray-500 mt-1 font-sans">
                  Rendering parametric CAD lines and dimensions
                </p>
              </div>
            ) : sanitizedSvgContent ? (
              <>
                <div
                  className={`w-full h-full flex items-center justify-center schematic-svg-inner transition-all duration-300 ${
                    isGenerating
                      ? "opacity-35 blur-[1.5px] pointer-events-none scale-[0.99] print:opacity-100 print:blur-none print:scale-100"
                      : "opacity-100 blur-none scale-100"
                  }`}
                  dangerouslySetInnerHTML={{ __html: sanitizedSvgContent }}
                />

                {/* Floating Loading Animation Overlay while regenerating updated schematic */}
                {isGenerating && (
                  <div className="print:hidden absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/60 backdrop-blur-[2px] transition-all duration-300 rounded">
                    <div className="flex flex-col items-center justify-center px-6 py-5 bg-white/95 rounded-xl border border-gray-200 shadow-xl max-w-xs mx-auto text-center font-sans">
                      <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center mb-3">
                        <Loader2 className="w-6 h-6 animate-spin text-[#0d3b66]" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900">
                        Updating Schematic Drawing...
                      </p>
                      <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                        Recalculating dimensions &amp; regenerating CAD vector
                        lines
                      </p>
                    </div>
                  </div>
                )}
              </>
            ) : typeof svg === "string" &&
              (svg.startsWith("/") || svg.startsWith("http")) ? (
              <>
                <img
                  src={svg}
                  alt="Pole Schematic"
                  className={`max-h-[245mm] max-w-full mx-auto object-contain block transition-all duration-300 ${
                    isGenerating
                      ? "opacity-35 blur-[1.5px] print:opacity-100 print:blur-none"
                      : "opacity-100 blur-none"
                  }`}
                />
                {isGenerating && (
                  <div className="print:hidden absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/60 backdrop-blur-[2px] rounded">
                    <div className="flex flex-col items-center justify-center px-6 py-5 bg-white/95 rounded-xl border border-gray-200 shadow-xl max-w-xs mx-auto text-center font-sans">
                      <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center mb-3">
                        <Loader2 className="w-6 h-6 animate-spin text-[#0d3b66]" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900">
                        Updating Schematic Drawing...
                      </p>
                      <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                        Recalculating dimensions &amp; regenerating CAD vector
                        lines
                      </p>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

export default SchematicReportPage;
