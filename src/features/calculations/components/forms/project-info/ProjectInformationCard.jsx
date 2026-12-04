import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Database,
  CheckCircle,
  Circle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Pencil,
  Copy,
  Check,
  X,
} from "lucide-react";
import { DEFAULT_MANAGEMENT_FIELDS } from "../../../services/salesforceProjectService";
import { DateInput } from "../../../../../shared/components/DateInput";

const BRAND_OPTIONS = [
  {
    id: "ys",
    label: "YS",
    logoSrc: "/images/ys-logo.png",
    logoAlt: "YS Logo",
  },
  {
    id: "yp",
    label: "YP",
    logoSrc: "/images/yp-logo.jpg",
    logoAlt: "YP Logo",
  },
];

const INPUT_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-gray-300 bg-white text-slate-900 placeholder:text-gray-400 text-xs md:text-sm outline-none transition-all focus:border-[#3399cc] focus:ring-1 focus:ring-[#3399cc] disabled:bg-gray-100 disabled:text-gray-600 disabled:border-gray-200 disabled:cursor-not-allowed";

const READONLY_INPUT_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-gray-200 bg-gray-100 text-gray-600 placeholder:text-gray-400 text-xs md:text-sm outline-none cursor-not-allowed";

const RESULT_READONLY_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-[#bed9ee] bg-[#e3eff8] text-slate-600 placeholder:text-gray-400 text-xs md:text-sm outline-none cursor-not-allowed";

const LABEL_CLASS = "block text-xs md:text-sm text-gray-700 mb-1.5";

/**
 * ProjectInformationCard
 * Section Salesforce Data di bawah Calculation Results.
 * - Mode Awal (Input): hanya tampil input Project No. (PJNO), History No., dan tombol Get Salesforce Data.
 * - Mode Result (setelah Get Salesforce Data berhasil):
 *   1. Section Input (netral): Project No. & History No. menjadi read-only + tombol Edit.
 *   2. Section Result (biru muda): tampil Request Subject (read-only) + tombol Copy.
 *   3. Section Report Cover Information (putih): auto-fill Report Number, Report Date (hari ini),
 *      dan Title Line 2 (OK/NG); Title Line 1 tetap blank agar user dapat copy/ketik manual.
 * - Mode Edit: menyembunyikan sementara Result & Report Cover kembali ke tampilan awal input
 *   PJNO & History No. dengan tombol Get Salesforce Data & Cancel (Cancel mengembalikan data sebelumnya utuh).
 * - Tombol Reset: menghapus data dan kembali ke tampilan awal (PJNO & History No. kosong).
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
  onChangeField,
  onChangeCoverField,
  onClearProject,
  onClearFetchError,
}) {
  const resultSectionRef = useRef(null);
  const copyTimerRef = useRef(null);

  const isSalesforceLoaded = Boolean(projectInfo?.requestId);
  const [isEditingSearch, setIsEditingSearch] = useState(false);
  const [copiedSubject, setCopiedSubject] = useState(false);

  const [searchProjectNo, setSearchProjectNo] = useState(
    projectInfo?.projectNo || "",
  );
  const [searchHistoryNo, setSearchHistoryNo] = useState(
    projectInfo?.historyNo || "",
  );
  const [searchValidationError, setSearchValidationError] = useState({
    projectNo: false,
    historyNo: false,
    message: "",
  });

  // Sinkronkan input pencarian saat projectInfo berubah (hanya di luar mode edit)
  useEffect(() => {
    if (isEditingSearch) return;
    setSearchProjectNo(projectInfo?.projectNo || "");
    setSearchHistoryNo(projectInfo?.historyNo || "");
  }, [projectInfo?.projectNo, projectInfo?.historyNo, isEditingSearch]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const showResultView = isSalesforceLoaded && !isEditingSearch;

  const combinedPreview =
    searchProjectNo.trim() && searchHistoryNo.trim()
      ? `${searchProjectNo.trim()}-${searchHistoryNo.trim()}`
      : "";

  const handleSubmitSearch = async (e) => {
    e.preventDefault();
    if (isSavedToDb || isFetching) return;

    const pNo = searchProjectNo.trim();
    const hNo = searchHistoryNo.trim();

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
    setSearchHistoryNo(projectInfo?.historyNo || "");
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
    setSearchHistoryNo(projectInfo?.historyNo || "");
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
    setCopiedSubject(false);
    setSearchProjectNo("");
    setSearchHistoryNo("");
    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    onClearProject?.();
  };

  const handleCopySubject = async () => {
    const text = String(projectInfo?.projectName || "").trim();
    if (!text) return;

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedSubject(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedSubject(false);
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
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
              Salesforce Data
            </h2>
            <p className="text-gray-500 text-sm hp:text-xs font-normal hp:hidden">
              Enter Project No. and History No. to get data from Salesforce.
            </p>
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
            className="p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/80 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-[#0d3b66] flex items-center gap-1.5 md:gap-2 text-xs md:text-sm font-medium">
                  <span className="w-1 h-4 md:h-5 bg-[#3399cc] rounded-full inline-block shrink-0" />
                  Salesforce Input
                </h3>
              </div>
              {isEditingSearch && (
                <span className="text-[11px] font-medium text-slate-500">
                  Editing lookup parameters
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] gap-3 sm:gap-4 items-end">
              {/* Input 1: Project No */}
              <div>
                <label className={LABEL_CLASS}>
                  Project No. (PJNO){" "}
                  <span className="text-red-500 font-semibold">*</span>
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
                  placeholder="e.g. 01"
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
                      <span>Get Salesforce Data</span>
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
            <div className="p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/80 space-y-4 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-[#0d3b66] flex items-center gap-1.5 md:gap-2 text-xs md:text-sm font-medium">
                    <span className="w-1 h-4 md:h-5 bg-[#3399cc] rounded-full inline-block shrink-0" />
                    Salesforce Input
                  </h3>
                </div>

                {!isSavedToDb && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="px-3.5 py-1.5 rounded text-xs md:text-sm font-medium bg-white hover:bg-[#eef2f6] text-[#0d3b66] border border-[#d0d7e2] hover:border-[#b8c2d1] shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className={LABEL_CLASS}>Project No. (PJNO)</label>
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
              </div>
            </div>

            {/* ── SECTION 2: SALESFORCE RESULT (Distinct Soft Sky-Blue Tone) ── */}
            <div
              ref={resultSectionRef}
              className="p-4 sm:p-5 rounded border border-[#bae0f5] bg-[#f0f7fc]/85 space-y-3 scroll-mt-20 mb-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-[#0d3b66] flex items-center gap-1.5 md:gap-2 text-xs md:text-sm font-medium">
                    <span className="w-1 h-4 md:h-5 bg-[#3399cc] rounded-full inline-block shrink-0" />
                    Salesforce Result
                  </h3>
                </div>
              </div>

              <div>
                <label className="block text-xs md:text-sm text-[#0d3b66]/90 font-medium mb-1.5">
                  Request Subject
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={projectInfo?.projectName || ""}
                    className={RESULT_READONLY_CLASS}
                  />
                  <button
                    type="button"
                    onClick={handleCopySubject}
                    disabled={!String(projectInfo?.projectName || "").trim()}
                    title="Copy Request Subject"
                    className={`h-10 px-3.5 rounded text-xs md:text-sm font-medium border transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      copiedSubject
                        ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                        : "bg-white hover:bg-[#e6f3fb] border-[#b7daf0] text-[#0d3b66]"
                    }`}
                  >
                    {copiedSubject ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Received Date & Person in Charge (hidden) */}
              {false && projectInfo && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>Received Date</label>
                    <DateInput
                      disabled={isSavedToDb}
                      value={
                        projectInfo.receivedDate ??
                        projectInfo.requestDate ??
                        ""
                      }
                      onChange={(val) => onChangeField?.("receivedDate", val)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Person in Charge</label>
                    <input
                      type="text"
                      disabled={isSavedToDb}
                      readOnly={isSavedToDb}
                      value={projectInfo.personInCharge || ""}
                      onChange={(e) =>
                        onChangeField?.("personInCharge", e.target.value)
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              )}

              {/* Company (Visual Logo Selector for Report Cover: YS / YP — hidden, auto YS) */}
              {false && projectInfo && (
                <div className="pt-4 border-t border-gray-200">
                  <label className={`${LABEL_CLASS} mb-2.5`}>
                    Company{" "}
                    <span className="font-normal text-gray-500">
                      (Cover Report Logo)
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {BRAND_OPTIONS.map((brand) => {
                      const isSelected =
                        (projectInfo.brandType || "ys") === brand.id;
                      return (
                        <button
                          key={brand.id}
                          type="button"
                          disabled={isSavedToDb}
                          aria-disabled={isSavedToDb}
                          onClick={() =>
                            !isSavedToDb &&
                            onChangeField?.("brandType", brand.id)
                          }
                          className={`w-full text-left p-4 rounded border transition-colors flex flex-col gap-3 ${
                            isSavedToDb
                              ? isSelected
                                ? "border-gray-300 bg-gray-100 text-gray-700 cursor-not-allowed select-none"
                                : "border-gray-200 bg-gray-100/60 text-gray-400 opacity-60 cursor-not-allowed select-none"
                              : isSelected
                                ? "border-blue-500 bg-blue-50/60 text-blue-900 cursor-pointer"
                                : "border-gray-200 hover:border-gray-400 text-gray-700 bg-white cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs md:text-sm font-medium">
                              {brand.label}
                            </span>
                            {isSelected ? (
                              <CheckCircle
                                className={`w-4 h-4 shrink-0 ${
                                  isSavedToDb
                                    ? "text-gray-500"
                                    : "text-blue-500"
                                }`}
                              />
                            ) : (
                              <Circle className="w-4 h-4 text-gray-300 shrink-0" />
                            )}
                          </div>
                          <div
                            className={`w-full h-14 px-3 py-2 rounded border border-gray-200 flex items-center justify-center ${
                              isSavedToDb ? "bg-gray-50" : "bg-white"
                            }`}
                          >
                            <img
                              src={brand.logoSrc}
                              alt={brand.logoAlt}
                              className={`max-h-full max-w-full object-contain ${
                                isSavedToDb && !isSelected
                                  ? "grayscale opacity-65"
                                  : ""
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* ── SECTION 3: REPORT COVER INFORMATION (Crisp White Tone) ── */}
            <div className="p-4 sm:p-5 rounded border border-gray-200 bg-white space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="text-[#0d3b66] flex items-center gap-1.5 md:gap-2 text-xs md:text-sm font-medium">
                  <span className="w-1 h-4 md:h-5 bg-[#3399cc] rounded-full inline-block shrink-0" />
                  Report Cover Information
                </h3>
              </div>

              {/* Row 1: Report Number & Recipient (殿) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>Report Number</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.reportNumber || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("reportNumber", e.target.value)
                    }
                    placeholder="e.g. C260217-000"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Recipient (殿)</label>
                  <input
                    type="text"
                    disabled={isSavedToDb}
                    readOnly={isSavedToDb}
                    value={coverInput?.recipient || ""}
                    onChange={(e) =>
                      onChangeCoverField?.("recipient", e.target.value)
                    }
                    placeholder="e.g. ○○株式会社"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Cover Title Line 1, Line 2, Line 3 (Vertical) */}
              <div className="space-y-3">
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

              {/* Report Date (below Title Line 3) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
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
            </div>
          </>
        )}
      </div>
    </div>
  );
}
