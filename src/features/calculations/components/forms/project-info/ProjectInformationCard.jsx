import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Pencil,
  X,
} from "lucide-react";
import {
  DEFAULT_MANAGEMENT_FIELDS,
  formatHistoryNoForApi,
  formatManagementCodeInput,
} from "../../../services/salesforceProjectService";
import { DateInput } from "../../../../../shared/components/DateInput";

const INPUT_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-gray-300 bg-white text-slate-900 placeholder:text-gray-400 text-xs md:text-sm outline-none transition-all focus:border-[#3399cc] focus:ring-1 focus:ring-[#3399cc] disabled:bg-gray-100 disabled:text-gray-600 disabled:border-gray-200 disabled:cursor-not-allowed";

const READONLY_INPUT_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-gray-200 bg-gray-100 text-gray-600 placeholder:text-gray-400 text-xs md:text-sm outline-none cursor-not-allowed";

const DEFAULT_PROJECT_NO = "C260217";
const DEFAULT_HISTORY_NO = "0";

const toDisplayHistoryInput = (value) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) {
    return String(Number(trimmed));
  }
  return trimmed;
};

const LABEL_CLASS = "block text-xs md:text-sm text-gray-700 mb-1.5";

/**
 * ProjectInformationCard
 * Section Salesforce Data di bawah Calculation Results.
 * - Mode Awal (Input): hanya tampil input Project No. (PJNO), History No., dan tombol Connect.
 * - Mode Result (setelah Connect berhasil):
 *   1. Section Input (netral): Project No. & History No. menjadi read-only + tombol Edit.
 *   2. Section Report Cover Information (putih): Recipient (殿), Title Line 1-3, dan Report Date.
 * - Mode Edit: menyembunyikan sementara Report Cover kembali ke tampilan awal input
 *   PJNO & History No. dengan tombol Connect & Cancel (Cancel mengembalikan data sebelumnya utuh).
 * - Tombol Reset: menghapus data dan kembali ke tampilan awal.
 */
export function ProjectInformationCard({
  sectionRef = null,
  projectInfo = null,
  coverInput = {},
  isFetching = false,
  fetchError = "",
  isSavedToDb = false,
  highlight = false,
  onFetchProject,
  onChangeCoverField,
  onClearProject,
  onClearFetchError,
}) {
  const resultSectionRef = useRef(null);

  const isSalesforceLoaded = Boolean(projectInfo?.requestId);
  const [isEditingSearch, setIsEditingSearch] = useState(false);

  const [searchProjectNo, setSearchProjectNo] = useState(
    projectInfo?.projectNo || DEFAULT_PROJECT_NO,
  );
  const [searchHistoryNo, setSearchHistoryNo] = useState(
    projectInfo?.historyNo
      ? toDisplayHistoryInput(projectInfo.historyNo)
      : DEFAULT_HISTORY_NO,
  );
  const [searchValidationError, setSearchValidationError] = useState({
    projectNo: false,
    historyNo: false,
    message: "",
  });

  // Sinkronkan input pencarian saat projectInfo berubah (hanya di luar mode edit)
  useEffect(() => {
    if (isEditingSearch) return;
    setSearchProjectNo(projectInfo?.projectNo || DEFAULT_PROJECT_NO);
    setSearchHistoryNo(
      projectInfo?.historyNo
        ? toDisplayHistoryInput(projectInfo.historyNo)
        : DEFAULT_HISTORY_NO,
    );
  }, [projectInfo?.projectNo, projectInfo?.historyNo, isEditingSearch]);

  const showResultView = isSalesforceLoaded && !isEditingSearch;

  const formattedHistoryPreview = formatHistoryNoForApi(searchHistoryNo);
  const combinedPreview =
    searchProjectNo.trim() && formattedHistoryPreview
      ? `${searchProjectNo.trim()}-${formattedHistoryPreview}`
      : "";

  const handleSubmitSearch = async (e) => {
    e.preventDefault();
    if (isSavedToDb || isFetching) return;

    const pNo = searchProjectNo.trim();
    const hNo = formatHistoryNoForApi(searchHistoryNo);

    if (!pNo || !hNo) {
      setSearchValidationError({
        projectNo: !pNo,
        historyNo: !hNo,
        message:
          "Both Project No. (PJNO) and History No. are required to get data from Salesforce.",
      });
      return;
    }

    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });

    const isFound = await onFetchProject?.({
      projectNo: pNo,
      historyNo: hNo,
      preserveExistingOnError: isEditingSearch,
    });

    if (isFound) {
      setIsEditingSearch(false);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 80);
    }
  };

  const handleStartEdit = () => {
    if (isSavedToDb || isFetching) return;
    setSearchProjectNo(projectInfo?.projectNo || "");
    setSearchHistoryNo(toDisplayHistoryInput(projectInfo?.historyNo || ""));
    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    onClearFetchError?.();
    setIsEditingSearch(true);
  };

  const handleCancelEdit = () => {
    if (isFetching) return;
    setSearchProjectNo(projectInfo?.projectNo || "");
    setSearchHistoryNo(toDisplayHistoryInput(projectInfo?.historyNo || ""));
    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    onClearFetchError?.();
    setIsEditingSearch(false);
  };

  const handleReset = () => {
    if (isSavedToDb || isFetching) return;
    setIsEditingSearch(false);
    setSearchProjectNo(DEFAULT_PROJECT_NO);
    setSearchHistoryNo(DEFAULT_HISTORY_NO);
    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    onClearProject?.();
  };

  const savedProjectLabel = projectInfo
    ? `${projectInfo.projectNo}${projectInfo.historyNo ? `-${projectInfo.historyNo}` : ""}`
    : "";

  return (
    <div
      ref={sectionRef}
      id="project-information-section"
      className={`bg-white rounded border overflow-visible shadow-xs scroll-mt-6 transition-all ${
        highlight
          ? "border-[#3399cc] ring-2 ring-[#3399cc]/40 shadow-md"
          : "border-gray-300"
      }`}
    >
      {/* ── Card Header ── */}
      <div className="px-6 py-4 hp:px-4 hp:py-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200">
        <div className="flex items-center gap-3 hp:gap-2">
          <div className="bg-blue-50 p-2 hp:p-1.5 rounded shrink-0 border border-blue-200">
            <Database className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-gray-900 text-sm hp:text-xs font-semibold mb-0.5">
              Get Data from Salesforce
            </h2>
          </div>
        </div>

        {showResultView && !isSavedToDb && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-1.5 rounded text-xs md:text-sm font-medium bg-white hover:bg-red-50 text-red-500 hover:text-red-600 border border-red-300 shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Reset Salesforce data and cover inputs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {/* ── Card Body ── */}
      <div className="p-4 sm:p-6">
        {/* ── Saved & Locked Banner ── */}
        {projectInfo && isSavedToDb && (
          <div className="px-4 py-3 rounded border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs md:text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">
                Draft saved to project {savedProjectLabel}.
              </span>{" "}
              This calculation draft and linked project information are now
              locked and can no longer be edited.
            </div>
          </div>
        )}

        {/* Hidden Management Fields (Default: A - S - G) */}
        <input
          type="hidden"
          name="region"
          value={projectInfo?.region || DEFAULT_MANAGEMENT_FIELDS.region}
        />
        <input
          type="hidden"
          name="author"
          value={projectInfo?.author || DEFAULT_MANAGEMENT_FIELDS.author}
        />
        <input
          type="hidden"
          name="responsibleDepartment"
          value={
            projectInfo?.responsibleDepartment ||
            DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment
          }
        />

        {/* ── SECTION 1: SALESFORCE INPUT (Neutral Gray Tone) ── */}
        {!showResultView ? (
          <form
            onSubmit={handleSubmitSearch}
            className="w-full sm:w-fit max-w-full p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/80 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-[220px_160px_auto] gap-3 sm:gap-4 items-end">
              {/* Input 1: Project No */}
              <div>
                <label className={LABEL_CLASS}>
                  PJNO <span className="text-red-500 font-semibold">*</span>
                </label>
                <input
                  type="text"
                  disabled={isSavedToDb || isFetching}
                  value={searchProjectNo}
                  onChange={(e) => {
                    setSearchProjectNo(e.target.value);
                    if (searchValidationError.projectNo) {
                      setSearchValidationError((prev) => ({
                        ...prev,
                        projectNo: false,
                        message: "",
                      }));
                    }
                  }}
                  placeholder="e.g. EPJ100001"
                  className={`${INPUT_CLASS} ${
                    searchValidationError.projectNo
                      ? "!border-red-500 !bg-[#fff5f5] ring-1 ring-red-200 text-red-900"
                      : ""
                  }`}
                />
              </div>

              {/* Input 2: History No */}
              <div>
                <label className={LABEL_CLASS}>
                  History No.{" "}
                  <span className="text-red-500 font-semibold">*</span>
                </label>
                <input
                  type="text"
                  disabled={isSavedToDb || isFetching}
                  value={searchHistoryNo}
                  onChange={(e) => {
                    setSearchHistoryNo(e.target.value);
                    if (searchValidationError.historyNo) {
                      setSearchValidationError((prev) => ({
                        ...prev,
                        historyNo: false,
                        message: "",
                      }));
                    }
                  }}
                  placeholder="e.g. 0"
                  className={`${INPUT_CLASS} ${
                    searchValidationError.historyNo
                      ? "!border-red-500 !bg-[#fff5f5] ring-1 ring-red-200 text-red-900"
                      : ""
                  }`}
                />
              </div>

              {/* Action Buttons: Get Salesforce Data (+ Cancel when editing) */}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isFetching || isSavedToDb}
                  className={`h-10 px-5 rounded text-xs md:text-sm font-medium bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap ${
                    highlight
                      ? "ring-2 !ring-[#3399cc] bg-[#e6f3fb] shadow-md"
                      : ""
                  }`}
                >
                  {isFetching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Connect</span>
                    </>
                  )}
                </button>

                {isEditingSearch && (
                  <button
                    type="button"
                    disabled={isFetching}
                    onClick={handleCancelEdit}
                    className="h-10 px-4 rounded text-xs md:text-sm font-medium bg-white hover:bg-gray-100 text-slate-600 border border-gray-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <X className="w-4 h-4" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
            </div>

            {combinedPreview && !isSavedToDb && (
              <p className="text-xs text-gray-500">
                Search query:{" "}
                <span className="font-mono font-medium text-[#0d3b66]">
                  {combinedPreview}
                </span>
              </p>
            )}

            {/* Validation Error */}
            {searchValidationError.message && (
              <div className="px-3.5 py-2.5 rounded border border-red-200 bg-red-50 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{searchValidationError.message}</span>
              </div>
            )}

            {/* Not Found / Fetch Error Alert */}
            {fetchError && !searchValidationError.message && (
              <div className="px-3.5 py-2.5 rounded border border-red-200 bg-red-50 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{fetchError}</span>
              </div>
            )}
          </form>
        ) : (
          <>
            {/* ── SECTION 1 (READ-ONLY): SALESFORCE INPUT SUMMARY (Neutral Gray Tone) ── */}
            <div className="w-full sm:w-fit max-w-full p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/80 mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-[220px_160px_auto] gap-3 sm:gap-4 items-end">
                <div>
                  <label className={LABEL_CLASS}>PJNO</label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={projectInfo?.projectNo || ""}
                    className={READONLY_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>History No.</label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={projectInfo?.historyNo || ""}
                    className={READONLY_INPUT_CLASS}
                  />
                </div>
                {!isSavedToDb && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="h-10 px-4 rounded text-xs md:text-sm font-medium bg-white hover:bg-[#eef2f6] text-[#0d3b66] border border-[#d0d7e2] hover:border-[#b8c2d1] shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            </div>

            {/* ── SECTION 2: REPORT COVER INFORMATION (Crisp White Tone) ── */}
            <div
              ref={resultSectionRef}
              className="w-full max-w-2xl p-4 sm:p-6 rounded border border-gray-200 bg-white space-y-5 scroll-mt-20"
            >
              <div className="flex items-center gap-2">
                <h3 className="text-[#0d3b66] flex items-center gap-1.5 md:gap-2 text-xs md:text-sm font-medium">
                  <span className="w-1 h-4 md:h-5 bg-[#3399cc] rounded-full inline-block shrink-0" />
                  Report Cover Information
                </h3>
              </div>

              {/* Row 1: Management Code (Left) & Report Number (Right) */}
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div className="w-full sm:w-44">
                  <label className={LABEL_CLASS}>Management Code</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={formatManagementCodeInput(
                      coverInput?.managementCode ?? "",
                    )}
                    onChange={(e) =>
                      onChangeCoverField?.(
                        "managementCode",
                        formatManagementCodeInput(e.target.value),
                      )
                    }
                    placeholder="No data"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="w-full sm:w-52">
                  <label className={LABEL_CLASS}>Report Number</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.reportNumber ?? ""}
                    onChange={(e) =>
                      onChangeCoverField?.("reportNumber", e.target.value)
                    }
                    placeholder="e.g. C260217-01"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Recipient (殿) — Below Management Code on Left, compact width */}
              <div className="w-full max-w-xs">
                <label className={LABEL_CLASS}>Recipient</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.recipient || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("recipient", e.target.value)
                    }
                    placeholder="No data"
                    className={INPUT_CLASS}
                  />
                  <span className="text-lg font-medium text-gray-700 shrink-0 select-none">
                    殿
                  </span>
                </div>
              </div>

              {/* Cover Title Line 1, Line 2, Line 3 — Centered */}
              <div className="w-full max-w-md mx-auto space-y-3">
                <div>
                  <label className={LABEL_CLASS}>Title Line 1</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.title1 || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("title1", e.target.value)
                    }
                    placeholder="Enter title line 1"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Title Line 2</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.title2 || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("title2", e.target.value)
                    }
                    placeholder="e.g. 強度検討 / 【強度 N.G】"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Title Line 3</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.title3 || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("title3", e.target.value)
                    }
                    placeholder="Optional"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Report Date — Centered below Title Line 3 */}
              <div className="w-full max-w-[240px] mx-auto">
                <label className={LABEL_CLASS}>Report Date</label>
                <DateInput
                  disabled={isSavedToDb}
                  value={coverInput?.date || ""}
                  onChange={(val) => onChangeCoverField?.("date", val)}
                  placeholder="yyyy-mm-dd"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
