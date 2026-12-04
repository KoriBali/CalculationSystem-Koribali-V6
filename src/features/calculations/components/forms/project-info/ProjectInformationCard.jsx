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
  "w-full h-10 px-3 md:px-4 rounded border border-gray-300 bg-white text-slate-900 placeholder:text-gray-400 text-xs md:text-sm outline-none transition-all focus:border-[#3399cc] focus:ring-1 focus:ring-[#3399cc] disabled:bg-gray-100 disabled:text-gray-600 disabled:border-gray-200";

const READONLY_INPUT_CLASS =
  "w-full h-10 px-3 md:px-4 rounded border border-gray-200 bg-gray-100 text-gray-600 placeholder:text-gray-400 text-xs md:text-sm outline-none cursor-not-allowed";

const LABEL_CLASS = "block text-xs md:text-sm text-gray-700 mb-1.5";

/**
 * ProjectInformationCard
 * Section Salesforce Data & Report Cover di bawah Calculation Results.
 * - Langsung tampil dalam keadaan blank (Project No., History No., Request Subject, dan Report Cover).
 * - User bisa mengisikan Project No. & History No. lalu klik "Get Salesforce Data" untuk mengambil
 *   data request dari Salesforce; setelah berhasil diambil, Request Subject menjadi read-only,
 *   Cover Line 1 otomatis terisi Request Subject, Line 2 otomatis OK/NG, dan Report Date otomatis hari ini (tetap editable).
 * - Received Date, Person in Charge, dan Company selector disembunyikan.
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
}) {
  const coverSectionRef = useRef(null);
  const [searchProjectNo, setSearchProjectNo] = useState(
    coverInput?.projectNo ?? projectInfo?.projectNo ?? "",
  );
  const [searchHistoryNo, setSearchHistoryNo] = useState(
    coverInput?.historyNo ?? projectInfo?.historyNo ?? "",
  );
  const [searchValidationError, setSearchValidationError] = useState({
    projectNo: false,
    historyNo: false,
    message: "",
  });

  const isSalesforceLoaded = Boolean(projectInfo?.requestId);

  // Sinkronkan input pencarian saat coverInput / projectInfo berubah (tetap editable sebelum submit)
  useEffect(() => {
    const nextProjectNo =
      coverInput?.projectNo !== undefined
        ? coverInput.projectNo
        : projectInfo?.projectNo || "";
    const nextHistoryNo =
      coverInput?.historyNo !== undefined
        ? coverInput.historyNo
        : projectInfo?.historyNo || "";
    setSearchProjectNo(nextProjectNo);
    setSearchHistoryNo(nextHistoryNo);
  }, [
    coverInput?.projectNo,
    coverInput?.historyNo,
    projectInfo?.projectNo,
    projectInfo?.historyNo,
  ]);

  const combinedPreview =
    searchProjectNo.trim() && searchHistoryNo.trim()
      ? `${searchProjectNo.trim()}-${searchHistoryNo.trim()}`
      : "";

  const hasAnyData = Boolean(
    isSalesforceLoaded ||
    searchProjectNo.trim() ||
    searchHistoryNo.trim() ||
    String(coverInput?.requestSubject || "").trim() ||
    String(coverInput?.reportNumber || "").trim() ||
    String(coverInput?.recipient || "").trim() ||
    String(coverInput?.title1 || "").trim() ||
    String(coverInput?.title2 || "").trim() ||
    String(coverInput?.title3 || "").trim() ||
    String(coverInput?.date || "").trim(),
  );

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
    const isFound = await onFetchProject?.({ projectNo: pNo, historyNo: hNo });
    if (isFound) {
      setTimeout(() => {
        coverSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 80);
    }
  };

  const handleReset = () => {
    if (isSavedToDb) return;
    setSearchProjectNo("");
    setSearchHistoryNo("");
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

  const isRequestSubjectReadOnly = isSalesforceLoaded || isSavedToDb;
  const requestSubjectValue = isSalesforceLoaded
    ? projectInfo?.projectName || ""
    : coverInput?.requestSubject || "";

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
              Salesforce Data &amp; Report Cover
            </h2>
            <p className="text-gray-500 text-sm hp:text-xs font-normal hp:hidden">
              Enter Project No. and History No. to get data from Salesforce, or
              fill in the report cover details below.
            </p>
          </div>
        </div>

        {hasAnyData && !isSavedToDb && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-1.5 rounded text-xs md:text-sm font-medium bg-white hover:bg-red-50 text-red-500 hover:text-red-600 border border-red-300 shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Clear Salesforce and cover data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Data</span>
            </button>
          </div>
        )}
      </div>

      {/* ── Card Body ── */}
      <div className="p-4 sm:p-6 space-y-6">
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

        {/* ── SECTION 1: Salesforce Project Lookup & Request Subject ── */}
        <form
          onSubmit={handleSubmitSearch}
          className="p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/60 space-y-4"
        >
          {!isSalesforceLoaded && !isSavedToDb && (
            <p className="text-xs text-slate-600">
              You can retrieve project details from Salesforce by entering{" "}
              <span className="font-medium text-slate-800">
                Project No. (PJNO)
              </span>{" "}
              and{" "}
              <span className="font-medium text-slate-800">History No.</span>,
              then clicking{" "}
              <span className="font-medium text-[#0d3b66]">
                Get Salesforce Data
              </span>
              .
            </p>
          )}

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
                  const val = e.target.value;
                  setSearchProjectNo(val);
                  onChangeCoverField?.("projectNo", val);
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
                  const val = e.target.value;
                  setSearchHistoryNo(val);
                  onChangeCoverField?.("historyNo", val);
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

            {/* Get Salesforce Data Button */}
            <button
              type="submit"
              disabled={isFetching || isSavedToDb}
              className={`h-10 px-5 rounded text-xs md:text-sm font-medium bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap ${
                highlight ? "ring-2 !ring-[#3399cc] bg-[#e6f3fb] shadow-md" : ""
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
          </div>

          {combinedPreview && !isSavedToDb && (
            <p className="text-xs text-gray-500">
              Search query:{" "}
              <span className="font-mono font-medium text-[#0d3b66]">
                {combinedPreview}
              </span>
            </p>
          )}

          {/* Validation Error (missing Project No / History No) */}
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

          {/* Request Subject (always visible, read-only once Salesforce data is fetched) */}
          <div className="pt-1">
            <label className={LABEL_CLASS}>Request Subject</label>
            <input
              type="text"
              readOnly={isRequestSubjectReadOnly}
              tabIndex={isRequestSubjectReadOnly ? -1 : undefined}
              value={requestSubjectValue}
              onChange={(e) => {
                if (isRequestSubjectReadOnly) return;
                onChangeCoverField?.("requestSubject", e.target.value);
              }}
              placeholder={
                isSalesforceLoaded
                  ? ""
                  : "Auto-filled from Salesforce or enter manually"
              }
              className={
                isRequestSubjectReadOnly ? READONLY_INPUT_CLASS : INPUT_CLASS
              }
            />
          </div>

          {/* Received Date & Person in Charge (hidden) */}
          {false && projectInfo && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Received Date</label>
                <DateInput
                  disabled={isSavedToDb}
                  value={
                    projectInfo.receivedDate ?? projectInfo.requestDate ?? ""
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
                        !isSavedToDb && onChangeField?.("brandType", brand.id)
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
                              isSavedToDb ? "text-gray-500" : "text-blue-500"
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
        </form>

        {/* ── SECTION 2: Report Cover Information ── */}
        <div
          ref={coverSectionRef}
          className="p-4 sm:p-5 rounded border border-gray-200 bg-gray-50/40 space-y-4 scroll-mt-20"
        >
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 bg-[#3399cc] rounded-full" />
            <h3 className="text-xs md:text-sm font-semibold text-[#0d3b66]">
              Report Cover Information
            </h3>
          </div>

          {/* Row 1: Report Number, Recipient (殿) & Report Date */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

          {/* Cover Title Line 1, Line 2, Line 3 (Vertical) */}
          <div className="space-y-3">
            <div>
              <label className={LABEL_CLASS}>Title Line 1</label>
              <input
                type="text"
                disabled={isSavedToDb}
                readOnly={isSavedToDb}
                value={coverInput?.title1 || ""}
                onChange={(e) => onChangeCoverField?.("title1", e.target.value)}
                placeholder="Auto-filled from Request Subject"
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
                onChange={(e) => onChangeCoverField?.("title2", e.target.value)}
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
                onChange={(e) => onChangeCoverField?.("title3", e.target.value)}
                placeholder="Optional"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
