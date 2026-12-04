import React from "react";
import { Pencil } from "lucide-react";
import {
  formatDateYS,
  formatCalculationNumber,
  formatManagementCode,
} from "../../../utils/reportFormatters";
import "../../../styles/report.css";

export default function LightingPoleReportContent({
  cover = {},
  pages = [],
  schematicSvg = null,
  isSchematicEdited = false,
  isSchematicGenerating = false,
  isSchematicSupported = true,
  schematicUnsupportedReason = null,
  onEditSchematic = null,
  onRegenerateSchematic = null,
  onEditCoverField = null,
}) {
  const coverFooterCode = (() => {
    const hasExplicitNo =
      cover?.calculationNumber !== undefined ||
      cover?.reportNumber !== undefined;
    const rawNo = String(cover?.calculationNumber ?? cover?.reportNumber ?? "")
      .trim()
      .replace(/^no\.?\s*/i, "");
    if (hasExplicitNo) return rawNo ? `${rawNo}_KOR` : "";
    const pNo = String(cover?.projectInfo?.projectNo || "").trim();
    const hNo = String(cover?.projectInfo?.historyNo || "").trim();
    return pNo && hNo ? `${pNo}-${hNo}_KOR` : "";
  })();

  const hasCoverData = Boolean(
    cover?.projectInfo ||
      String(cover?.managementCode || "").trim() ||
      String(cover?.calculationNumber || cover?.reportNumber || "").trim() ||
      String(cover?.recipient || "").trim() ||
      String(cover?.projectName || cover?.title1 || "").trim() ||
      String(cover?.coverTopText || cover?.title2 || "").trim() ||
      String(cover?.coverBottomText || cover?.title3 || "").trim() ||
      String(cover?.date || "").trim(),
  );
  // Temporarily hidden — ganti kembali ke `Boolean(onEditCoverField && hasCoverData)` saat fitur edit cover diaktifkan
  const canEditCover = false && Boolean(onEditCoverField && hasCoverData);

  return (
    <>
      {/* ================================= COVER PAGE ================================= */}
      <div className="page-preview">
        <div className="page-a4 page-cover">
          <div className="page-content page-content-border cover-border">
            {/* Header cover: management mark & calculation number */}
            <div className="flex justify-between">
              <p className="cover-row-1 ml-[10px] tracking-[0.1em] min-w-[200px]">
                <span className="jp">管理記号 : </span>
                <span>{formatManagementCode(cover?.managementCode)}</span>
              </p>
              <div className="relative cover-row-1 mr-[10px] flex justify-center items-center min-w-[200px]">
                {canEditCover && (
                  <button
                    type="button"
                    onClick={() => onEditCoverField("calculationNumber")}
                    title="Edit Report Number"
                    aria-label="Edit Report Number"
                    className="cover-edit-btn print:hidden absolute -left-[28px] top-1/2 -translate-y-1/2"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="tracking-[0.1em] jp">計算書番号 : </span>
                <span className="cover-calc-no">
                  {formatCalculationNumber(cover?.calculationNumber)}
                </span>
              </div>
            </div>

            {/* Recipient */}
            <div className="cover-row-2 ml-[10px] jp">
              <span>{cover?.recipient || ""}</span>
              <span>殿</span>
            </div>

            {/* Main title */}
            <h1 className="cover-title text-center jp">強 度 計 算 書</h1>

            {/* Project information block */}
            <div className="cover-double-line">
              <p className="relative cover-inner-text cover-inner-text-line text-center py-[7px] min-h-[36px] jp">
                {cover?.projectName || cover?.title1 || <>&nbsp;</>}
                {canEditCover && (
                  <button
                    type="button"
                    onClick={() => onEditCoverField("title1")}
                    title="Edit Cover Title 1"
                    aria-label="Edit Cover Title 1"
                    className="cover-edit-btn print:hidden absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </p>
              <p className="relative cover-inner-text cover-inner-text-line text-center py-[7px] min-h-[36px] jp">
                {cover?.coverTopText || cover?.title2 || <>&nbsp;</>}
                {canEditCover && (
                  <button
                    type="button"
                    onClick={() => onEditCoverField("title2")}
                    title="Edit Cover Title 2"
                    aria-label="Edit Cover Title 2"
                    className="cover-edit-btn print:hidden absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </p>
              <p className="relative cover-inner-text text-center py-[7px] min-h-[36px] jp">
                {cover?.coverBottomText || cover?.title3 || <>&nbsp;</>}
                {canEditCover && (
                  <button
                    type="button"
                    onClick={() => onEditCoverField("title3")}
                    title="Edit Cover Title 3"
                    aria-label="Edit Cover Title 3"
                    className="cover-edit-btn print:hidden absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </p>
            </div>

            {/* Date & logo */}
            <div className="cover-row-3 text-center jp">
              <span className="relative inline-block min-w-[90px]">
                {cover?.date ? formatDateYS(cover.date) : <>&nbsp;</>}
                {canEditCover && (
                  <button
                    type="button"
                    onClick={() => onEditCoverField("date")}
                    title="Edit Report Date"
                    aria-label="Edit Report Date"
                    className="cover-edit-btn print:hidden absolute -right-7 top-1/2 -translate-y-1/2"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </span>
            </div>
            <img
              src={
                cover?.brandType === "yp"
                  ? "/images/yp-logo.jpg"
                  : "/images/ys-logo.png"
              }
              alt={cover?.brandType === "yp" ? "logo YP" : "logo YS"}
              className={`mx-auto w-[300px] h-auto ${
                cover?.brandType === "yp" ? "mt-[22px]" : ""
              }`}
            />
          </div>

          {coverFooterCode && (
            <div className="cover-footer-code">{coverFooterCode}</div>
          )}
        </div>
      </div>

      {/* ============================ PAGINATED PAGES (P-1, P-2, P-3, ...) ============================ */}
      {pages?.map((pageItem, i) => {
        const pageNumber = i + 1;

        // Dedicated full-page block (e.g., Page 2 Schematic — always 1 standalone page)
        if (pageItem && !Array.isArray(pageItem) && pageItem.__dedicatedPage) {
          return (
            <React.Fragment key={pageItem.id || `dedicated-${i}`}>
              {typeof pageItem.renderPage === "function"
                ? pageItem.renderPage({
                    pageNumber,
                    cover,
                    schematic: {
                      svg: schematicSvg,
                      isEdited: isSchematicEdited,
                      isGenerating: isSchematicGenerating,
                      isSupported: isSchematicSupported,
                      unsupportedMessage: schematicUnsupportedReason,
                      onEdit: isSchematicSupported ? onEditSchematic : null,
                      onRegenerate: isSchematicSupported
                        ? onRegenerateSchematic
                        : null,
                    },
                  })
                : pageItem.node}
            </React.Fragment>
          );
        }

        return (
          <div className="page-preview" key={`page-${i}`}>
            <div className="page-a4">
              <div className="page-header">
                No. {cover?.calculationNumber ?? ""} P-{pageNumber}
              </div>
              <div className="page1-content">{pageItem}</div>
            </div>
          </div>
        );
      })}
    </>
  );
}
