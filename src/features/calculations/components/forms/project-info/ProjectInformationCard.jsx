import React, { useState, useRef } from "react";
import {
  Search,
  Database,
  CheckCircle,
  Circle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  USE_MOCK_SALESFORCE,
  DEFAULT_MANAGEMENT_FIELDS,
} from "../../../services/salesforceProjectService";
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
  "w-full px-3 py-2 rounded border border-gray-300 text-xs md:text-sm outline-none focus:border-gray-700 bg-white transition-colors";

const LABEL_CLASS = "block text-xs font-medium text-gray-700 mb-1 sm:mb-1.5";

/**
 * ProjectInformationCard
 * Section Project Information di bawah Structural Schematic Preview.
 * - Pencarian wajib 2 input: Project No & History No (tarik data dari Salesforce via BE).
 * - Menampilkan field editable Project Information + pilihan Brand Type (YS / YP) dengan gambar logo.
 * - Region / Author / Responsible Department disembunyikan dengan nilai default A - S - G.
 * - Menyediakan aksi Generate Report.
 */
export function ProjectInformationCard({
  sectionRef = null,
  projectInfo = null,
  isFetching = false,
  fetchError = "",
  isSaving = false,
  isSavedToDb = false,
  isCalculationNG = false,
  isReadyToReport = false,
  isGeneratingReport = false,
  onFetchProject,
  onChangeField,
  onSaveProject,
  onGenerateReport,
  onClearProject,
}) {
  const formFieldsRef = useRef(null);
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

  const handleSubmitSearch = async (e) => {
    e.preventDefault();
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
        formFieldsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    }
  };

  const handleReset = () => {
    setSearchProjectNo("");
    setSearchHistoryNo("");
    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    onClearProject?.();
  };

  return (
    <div
      ref={sectionRef}
      id="project-information-section"
      className="bg-white rounded border border-gray-300 overflow-visible shadow-xs scroll-mt-6"
    >
      {/* ── Card Header (Matches Calculation Results & Schematic Preview header) ── */}
      <div className="px-6 py-4 hp:px-4 hp:py-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200">
        <div className="flex items-center gap-3 hp:gap-2">
          <div className="bg-gray-100 p-2 hp:p-1.5 rounded shrink-0 border border-gray-200">
            <Database className="w-5 h-5 text-gray-800" />
          </div>
          <div>
            <h2 className="text-gray-900 text-sm hp:text-xs font-semibold mb-0.5">
              Salesforce Data
            </h2>
            <p className="text-gray-500 text-xs font-normal hp:hidden">
              Search and load data from Salesforce using Project No. (PJNO) and
              History No.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Temporarily hidden until Save to Database endpoint is ready:
          {projectInfo && isSavedToDb && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Saved to Database</span>
            </span>
          )}
          {projectInfo && !isSavedToDb && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <span>Not Saved Yet</span>
            </span>
          )}
          */}
          {projectInfo && (
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-2 rounded text-xs md:text-sm font-medium bg-white hover:bg-red-50 text-red-500 hover:text-red-600 border border-red-300 shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              title="Clear linked project information"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear Data</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Card Body ── */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* ── STEP 1: Filter Search (2 Mandatory Inputs: Project No & History No) ── */}
        <form
          onSubmit={handleSubmitSearch}
          className="p-4 rounded border border-gray-200 bg-gray-50/70 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] gap-3 sm:gap-4 items-end">
            {/* Input 1: Project No */}
            <div>
              <label className={LABEL_CLASS}>
                Project No. (PJNO){" "}
                <span className="text-red-500 font-semibold">*</span>
              </label>
              <input
                type="text"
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
                placeholder="e.g. B260027"
                className={`${INPUT_CLASS} ${
                  searchValidationError.projectNo
                    ? "border-red-500 focus:border-red-600"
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
                placeholder="e.g. 001"
                className={`${INPUT_CLASS} ${
                  searchValidationError.historyNo
                    ? "border-red-500 focus:border-red-600"
                    : ""
                }`}
              />
            </div>

            {/* Get from Salesforce Button */}
            <button
              type="submit"
              disabled={isFetching}
              className="h-[38px] px-5 rounded text-xs md:text-sm font-medium bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isFetching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Load Salesforce Data</span>
                </>
              )}
            </button>
          </div>

          {/* Mock hint (hanya tampil selama mode cangkang / mock aktif) */}
          {USE_MOCK_SALESFORCE && (
            <p className="text-[12px] text-gray-500">
              Preview mode (dummy data): try{" "}
              <span className="font-mono font-medium text-gray-700">
                B260027
              </span>{" "}
              / <span className="font-mono font-medium text-gray-700">001</span>{" "}
              (YS) or{" "}
              <span className="font-mono font-medium text-gray-700">
                B260028
              </span>{" "}
              / <span className="font-mono font-medium text-gray-700">002</span>{" "}
              (YP).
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
        </form>

        {/* ── STEP 2: Editable Project Information Form (Single Clean Panel, No Sub-Groups) ── */}
        {projectInfo && (
          <div ref={formFieldsRef} className="space-y-4 scroll-mt-20">
            {/* Hidden Management Fields (Default: A - S - G) */}
            <input
              type="hidden"
              name="region"
              value={projectInfo.region || DEFAULT_MANAGEMENT_FIELDS.region}
            />
            <input
              type="hidden"
              name="author"
              value={projectInfo.author || DEFAULT_MANAGEMENT_FIELDS.author}
            />
            <input
              type="hidden"
              name="responsibleDepartment"
              value={
                projectInfo.responsibleDepartment ||
                DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment
              }
            />

            <div className="rounded border border-gray-200 bg-gray-50/40 p-4 sm:p-5 space-y-5">
              {/* 3 Main Fields (1 Row on Desktop: Received Date -> Request Subject -> Person in Charge) */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_1.2fr] gap-4">
                <div>
                  <label className={LABEL_CLASS}>Received Date</label>
                  <DateInput
                    value={
                      projectInfo.receivedDate ?? projectInfo.requestDate ?? ""
                    }
                    onChange={(val) => onChangeField?.("receivedDate", val)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Request Subject</label>
                  <input
                    type="text"
                    value={projectInfo.projectName || ""}
                    onChange={(e) =>
                      onChangeField?.("projectName", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Person in Charge</label>
                  <input
                    type="text"
                    value={projectInfo.personInCharge || ""}
                    onChange={(e) =>
                      onChangeField?.("personInCharge", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Company (Visual Logo Selector for Report Cover: YS / YP) */}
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
                        onClick={() => onChangeField?.("brandType", brand.id)}
                        className={`w-full text-left p-4 rounded border transition-colors cursor-pointer flex flex-col gap-3 ${
                          isSelected
                            ? "border-blue-500 bg-blue-50/60 text-blue-900"
                            : "border-gray-200 hover:border-gray-400 text-gray-700 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs md:text-sm font-medium">
                            {brand.label}
                          </span>
                          {isSelected ? (
                            <CheckCircle className="w-4 h-4 text-blue-500 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-gray-300 shrink-0" />
                          )}
                        </div>
                        <div className="w-full h-14 px-3 py-2 rounded border border-gray-200 bg-white flex items-center justify-center">
                          <img
                            src={brand.logoSrc}
                            alt={brand.logoAlt}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
