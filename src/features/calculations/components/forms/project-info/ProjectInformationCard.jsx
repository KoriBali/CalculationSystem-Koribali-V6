import React, { useState } from "react";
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
 * - Menampilkan 15 field editable + pilihan Brand Type (YS / YP) dengan gambar logo.
 * - Menyediakan aksi Save ke Database dan Generate Report.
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
          "Both Project No and History No are required to fetch project data.",
      });
      return;
    }

    setSearchValidationError({
      projectNo: false,
      historyNo: false,
      message: "",
    });
    await onFetchProject?.({ projectNo: pNo, historyNo: hNo });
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
              Project Information
            </h2>
            <p className="text-gray-500 text-xs font-normal hp:hidden">
              Fetch project data from Salesforce using Project No and History No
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
              className="px-5 py-2 rounded text-xs md:text-sm font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 shadow-xs transition-all flex items-center gap-2 cursor-pointer"
              title="Clear linked project information"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear</span>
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
                Project No <span className="text-red-500 font-semibold">*</span>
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
                History No <span className="text-red-500 font-semibold">*</span>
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

            {/* Fetch Button */}
            <button
              type="submit"
              disabled={isFetching}
              className="h-[38px] px-5 rounded text-xs md:text-sm font-medium bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isFetching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Fetching...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Fetch Project Data</span>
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

        {/* ── STEP 2: Editable Project Information Form (Grouped Sub-Panels, Unified 4-Col Grid) ── */}
        {projectInfo && (
          <div className="space-y-4">
            {/* ── Group 1: Project & Management ── */}
            <div className="rounded border border-gray-200 bg-gray-50/40 p-4 sm:p-5">
              <div className="pb-2.5 mb-4 border-b border-gray-200">
                <h3 className="text-xs font-medium text-gray-900">
                  Project &amp; Management
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className={LABEL_CLASS}>Project Name</label>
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
                  <label className={LABEL_CLASS}>Region</label>
                  <input
                    type="text"
                    value={
                      projectInfo.region ?? DEFAULT_MANAGEMENT_FIELDS.region
                    }
                    onChange={(e) => onChangeField?.("region", e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Author</label>
                  <input
                    type="text"
                    value={
                      projectInfo.author ?? DEFAULT_MANAGEMENT_FIELDS.author
                    }
                    onChange={(e) => onChangeField?.("author", e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Responsible Department</label>
                  <input
                    type="text"
                    value={
                      projectInfo.responsibleDepartment ??
                      DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment
                    }
                    onChange={(e) =>
                      onChangeField?.("responsibleDepartment", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* ── Group 2: Client & Request Details ── */}
            <div className="rounded border border-gray-200 bg-gray-50/40 p-4 sm:p-5">
              <div className="pb-2.5 mb-4 border-b border-gray-200">
                <h3 className="text-xs font-medium text-gray-900">
                  Client &amp; Request Details
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[1.5fr_1fr_1fr_1fr_1fr] gap-4">
                <div className="sm:col-span-2 xl:col-span-1">
                  <label className={LABEL_CLASS}>Company Name</label>
                  <input
                    type="text"
                    value={projectInfo.companyName || ""}
                    onChange={(e) =>
                      onChangeField?.("companyName", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Classification</label>
                  <input
                    type="text"
                    value={projectInfo.classification || ""}
                    onChange={(e) =>
                      onChangeField?.("classification", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Request Type</label>
                  <input
                    type="text"
                    value={projectInfo.requestType || ""}
                    onChange={(e) =>
                      onChangeField?.("requestType", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="lg:col-span-2 xl:col-span-1">
                  <label className={LABEL_CLASS}>Request Date</label>
                  <DateInput
                    value={projectInfo.requestDate || ""}
                    onChange={(val) => onChangeField?.("requestDate", val)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="lg:col-span-2 xl:col-span-1">
                  <label className={LABEL_CLASS}>Requested Date</label>
                  <DateInput
                    value={projectInfo.requestedDate || ""}
                    onChange={(val) => onChangeField?.("requestedDate", val)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* ── Group 3: Reception & Delivery ── */}
            <div className="rounded border border-gray-200 bg-gray-50/40 p-4 sm:p-5">
              <div className="pb-2.5 mb-4 border-b border-gray-200">
                <h3 className="text-xs font-medium text-gray-900">
                  Reception &amp; Delivery
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className={LABEL_CLASS}>Reception No</label>
                  <input
                    type="text"
                    value={projectInfo.receptionNo || ""}
                    onChange={(e) =>
                      onChangeField?.("receptionNo", e.target.value)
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
                <div>
                  <label className={LABEL_CLASS}>Delivery Schedule</label>
                  <DateInput
                    value={projectInfo.deliverySchedule || ""}
                    onChange={(val) => onChangeField?.("deliverySchedule", val)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Delivery Quantity</label>
                  <input
                    type="text"
                    value={projectInfo.deliveryQuantity || ""}
                    onChange={(e) =>
                      onChangeField?.("deliveryQuantity", e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* ── Group 4: Brand Type (Visual Logo Selector for Report Cover) ── */}
            <div className="rounded border border-gray-200 bg-gray-50/40 p-4 sm:p-5">
              <div className="pb-2.5 mb-4 border-b border-gray-200">
                <h3 className="text-xs font-medium text-gray-900">
                  Brand Type{" "}
                  <span className="text-xs font-normal text-gray-500">
                    (Cover Report Logo)
                  </span>
                </h3>
              </div>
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

            {/* ── Footer Action Buttons: Generate Report (Save temporarily hidden) ── */}
            <div className="pt-4 border-t border-gray-200 flex flex-wrap items-center justify-end gap-3">
              {/* Temporarily hidden until Save to Database endpoint is ready:
              <button
                type="button"
                onClick={onSaveProject}
                disabled={isSaving || !isReadyToReport}
                className={`px-6 py-2.5 rounded text-xs md:text-sm font-medium transition-all flex items-center gap-2 ${
                  isSaving || !isReadyToReport
                    ? "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed"
                    : isSavedToDb
                      ? "bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 shadow-xs cursor-pointer"
                      : "bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm cursor-pointer"
                }`}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : isSavedToDb ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save</span>
                  </>
                )}
              </button>
              */}

              <button
                type="button"
                onClick={onGenerateReport}
                disabled={!isReadyToReport || isGeneratingReport}
                className={`px-6 py-2.5 rounded text-xs md:text-sm font-medium transition-all flex items-center gap-2 shadow-sm ${
                  isReadyToReport && !isGeneratingReport
                    ? "bg-[#0d3b66] text-white hover:bg-[#0a2e50] cursor-pointer"
                    : "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed"
                }`}
              >
                {isGeneratingReport ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Report...</span>
                  </>
                ) : (
                  <>
                    <span>Generate Report</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
