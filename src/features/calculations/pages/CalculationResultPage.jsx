// src/features/calculations/pages/CalculationResultPage.jsx
/**
 * ============================================================================
 * CALCULATION RESULT PAGE (CalculationResultPage)
 * ============================================================================
 * Halaman khusus hasil kalkulasi struktural di alur Project Tools:
 *   Project Tools > Calculation > Result (> Report)
 *
 * Menampilkan:
 * 1. Calculation Results Table (ResultsTableView)
 * 2. Salesforce Data & Report Cover Information (ProjectInformationCard)
 * 3. Tombol aksi "Generate Report"
 * 4. Schematic Preview + Schematic Editor Modal (useSchematicBridge)
 * ============================================================================
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams, useLocation, Navigate } from "react-router-dom";
import { Helmet } from "react-helmet";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Loader2,
  Lock,
  Calculator,
  X,
} from "lucide-react";

import { useReport } from "../../report/hooks/useReport";
import { ResultsTableView } from "../components/tables/pole-result/ResultTableView";
import { ProjectInformationCard } from "../components/forms/project-info/ProjectInformationCard";
import { SchematicPreviewCard } from "../components/schematic/SchematicPreviewCard";
import { SchematicEditorModal } from "../components/schematic/SchematicEditorModal";
import { ToastModal } from "../components/modals/ToastModal";
import { ReportLoadingModal } from "../../report/components/modals/ReportLoadingModal";
import { ReportErrorModal } from "../../report/components/modals/ReportErrorModal";
import {
  fetchSalesforceProject,
  isStructuralCalculationNG,
  buildReportCoverFromProjectInfo,
  buildDefaultReportNumber,
  buildDefaultManagementCode,
  getTodayLocalIsoDate,
} from "../services/salesforceProjectService";
import {
  useSchematicBridge,
  DEFAULT_SCHEMATIC_URL,
} from "../hooks/useSchematicBridge";
import { mapInputToSchematicParameters } from "../utils/standardPoleSchematicMapper";

const readSessionJson = (key, fallback = null) => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export default function CalculationResultPage() {
  const { type } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const projectType =
    type || sessionStorage.getItem("projectType") || "lighting-project";

  // Scroll ke atas saat halaman Result dibuka (kecuali ada fokus langsung ke Salesforce Data)
  useEffect(() => {
    if (!location.state?.focusSalesforce) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [location.state?.focusSalesforce]);

  // ─── 1. LOAD CALCULATION RESULTS & INPUT SNAPSHOT FROM SESSION ──────────────
  const sessionSnapshot = useMemo(() => {
    const results = readSessionJson(`${projectType}_results`, []);
    const displayResult = readSessionJson(`${projectType}_displayResult`, null);
    const poles = readSessionJson(`${projectType}_poles`, []);
    const arms = readSessionJson(`${projectType}_arms`, []);
    const directObjects = readSessionJson(`${projectType}_directObjects`, []);
    const overheadWires = readSessionJson(`${projectType}_overheadWires`, []);
    const condition = readSessionJson(`${projectType}_condition`, {});
    const poleConfig = readSessionJson(`${projectType}_poleConfig`, {});
    const taperPoleStandard = readSessionJson(
      `${projectType}_taperPoleStandard`,
      null,
    );
    const standardPreset = readSessionJson(
      `${projectType}_standardPreset`,
      null,
    );
    const isCalculatedPole =
      sessionStorage.getItem(`${projectType}_isCalculatedPole`) === "true";

    const activeGroundPosition =
      taperPoleStandard?.groundPosition ||
      standardPreset?.groundPosition ||
      condition?.groundPosition ||
      "onGL";

    return {
      results: Array.isArray(results) ? results : [],
      displayResult,
      poles: Array.isArray(poles) ? poles : [],
      arms: Array.isArray(arms) ? arms : [],
      directObjects: Array.isArray(directObjects) ? directObjects : [],
      overheadWires: Array.isArray(overheadWires) ? overheadWires : [],
      condition: condition || {},
      poleConfig: poleConfig || {},
      taperPoleStandard,
      standardPreset,
      activeGroundPosition,
      isCalculatedPole,
    };
  }, [projectType, location.key]);

  const hasCalculationResults = Boolean(
    sessionSnapshot.results.length > 0 && sessionSnapshot.displayResult,
  );
  const isResultsStale = !sessionSnapshot.isCalculatedPole;

  const isCalculationNG = useMemo(
    () =>
      isStructuralCalculationNG(
        sessionSnapshot.results,
        sessionSnapshot.displayResult,
      ),
    [sessionSnapshot.results, sessionSnapshot.displayResult],
  );

  // ─── 2. SALESFORCE PROJECT INFORMATION & REPORT COVER STATE ─────────────────
  const report = useReport(projectType);
  const projectInfoRef = useRef(null);
  const [highlightSalesforceCard, setHighlightSalesforceCard] = useState(false);
  const [toast, setToast] = useState(null);
  const [showCalcRequiredModal, setShowCalcRequiredModal] = useState(false);

  const EMPTY_COVER_INPUT = useMemo(
    () => ({
      projectNo: "",
      historyNo: "",
      requestSubject: "",
      managementCode: "",
      reportNumber: "",
      recipient: "",
      title1: "",
      title2: "",
      title3: "",
      date: "",
    }),
    [],
  );

  const [projectInfo, setProjectInfo] = useState(() =>
    readSessionJson(`${projectType}_salesforceProjectInfo`, null),
  );

  const [coverInput, setCoverInput] = useState(() => {
    try {
      const savedCover = sessionStorage.getItem(`${projectType}_coverInput`);
      const savedSf = sessionStorage.getItem(
        `${projectType}_salesforceProjectInfo`,
      );
      const sf = savedSf ? JSON.parse(savedSf) : null;

      if (savedCover) {
        const parsed = JSON.parse(savedCover);
        const defaultMgmt = sf ? buildDefaultManagementCode(sf) : "";
        const legacyFullReqNo =
          sf?.projectNo && sf?.historyNo
            ? `${sf.projectNo}-${sf.historyNo}`
            : sf?.requestNo || "";
        const shortDefaultReportNo = sf
          ? buildDefaultReportNumber(
              sf.projectNo || sf.requestNo,
              sf.historyNo,
            )
          : "";
        const nextReportNumber =
          shortDefaultReportNo &&
          (!parsed.reportNumber ||
            parsed.reportNumber === legacyFullReqNo ||
            parsed.reportNumber === sf?.requestNo)
            ? shortDefaultReportNo
            : parsed.reportNumber;

        return {
          ...EMPTY_COVER_INPUT,
          ...parsed,
          managementCode:
            parsed.managementCode !== undefined
              ? parsed.managementCode
              : defaultMgmt,
          reportNumber: nextReportNumber,
        };
      }
      if (sf) {
        const sfReportNumber = buildDefaultReportNumber(
          sf?.projectNo || sf?.requestNo,
          sf?.historyNo,
        );
        return {
          ...EMPTY_COVER_INPUT,
          projectNo: sf?.projectNo || "",
          historyNo: sf?.historyNo || "",
          requestSubject: sf?.projectName || "",
          managementCode: buildDefaultManagementCode(sf),
          reportNumber: sfReportNumber,
          recipient: sf?.recipient || "",
          title1: sf?.projectName || "",
          date: getTodayLocalIsoDate(),
        };
      }
      return EMPTY_COVER_INPUT;
    } catch {
      return EMPTY_COVER_INPUT;
    }
  });

  const [isSavedToDb, setIsSavedToDb] = useState(() => {
    try {
      return (
        sessionStorage.getItem(`${projectType}_salesforceProjectSaved`) ===
        "true"
      );
    } catch {
      return false;
    }
  });

  const [isFetchingProject, setIsFetchingProject] = useState(false);
  const [projectFetchError, setProjectFetchError] = useState("");

  // Sinkronkan state Salesforce, Cover Input, dan status Save ke sessionStorage
  useEffect(() => {
    try {
      if (projectInfo) {
        sessionStorage.setItem(
          `${projectType}_salesforceProjectInfo`,
          JSON.stringify(projectInfo),
        );
      } else {
        sessionStorage.removeItem(`${projectType}_salesforceProjectInfo`);
      }
      sessionStorage.setItem(
        `${projectType}_coverInput`,
        JSON.stringify(coverInput),
      );
      sessionStorage.setItem(
        `${projectType}_salesforceProjectSaved`,
        isSavedToDb ? "true" : "false",
      );
    } catch {}
  }, [projectType, projectInfo, coverInput, isSavedToDb]);

  // Sinkronkan Line 2 (OK/NG) otomatis jika hasil kalkulasi berubah dan Line 2 masih memakai nilai otomatis
  useEffect(() => {
    if (!projectInfo?.requestId || isSavedToDb) return;
    setCoverInput((prev) => {
      if (
        prev.title2 === "強度検討" ||
        prev.title2 === "【強度 N.G】" ||
        prev.title2 === ""
      ) {
        const nextTitle2 = isCalculationNG ? "【強度 N.G】" : "強度検討";
        if (prev.title2 !== nextTitle2) {
          return { ...prev, title2: nextTitle2 };
        }
      }
      return prev;
    });
  }, [isCalculationNG, projectInfo?.requestId, isSavedToDb]);

  // Saat diarahkan dari Report page karena belum Get Salesforce Data:
  // scroll tepat ke section Salesforce Data & highlight tombolnya.
  const salesforceFocusTimersRef = useRef([]);
  useEffect(() => {
    return () => {
      salesforceFocusTimersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    if (!location.state?.focusSalesforce) return;
    setHighlightSalesforceCard(true);
    navigate(location.pathname, { replace: true, state: null });

    const scrollTimer = setTimeout(() => {
      projectInfoRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 150);

    const highlightTimer = setTimeout(() => {
      setHighlightSalesforceCard(false);
    }, 2400);

    salesforceFocusTimersRef.current.push(scrollTimer, highlightTimer);
  }, [location.state?.focusSalesforce, location.pathname, navigate]);

  const handleFetchProject = async ({
    projectNo,
    historyNo,
    preserveExistingOnError = false,
  }) => {
    if (isSavedToDb) return false;
    setIsFetchingProject(true);
    setProjectFetchError("");
    try {
      const res = await fetchSalesforceProject({ projectNo, historyNo });
      if (!res?.found) {
        if (!preserveExistingOnError) {
          setProjectInfo(null);
          setIsSavedToDb(false);
        }
        setProjectFetchError(
          res?.message ||
            "Project data not found for the entered Project No and History No.",
        );
        return false;
      }
      setProjectInfo(res.data);
      const fetchedProjectNo = res.data.projectNo || projectNo;
      const fetchedHistoryNo = res.data.historyNo || historyNo;
      const fetchedReportNumber = buildDefaultReportNumber(
        fetchedProjectNo || res.data.requestNo,
        fetchedHistoryNo,
      );
      setCoverInput({
        ...EMPTY_COVER_INPUT,
        projectNo: fetchedProjectNo,
        historyNo: fetchedHistoryNo,
        requestSubject: res.data.projectName || "",
        managementCode: buildDefaultManagementCode(res.data),
        reportNumber: fetchedReportNumber,
        recipient: res.data.recipient || "",
        title1: res.data.projectName || "",
        title2: isCalculationNG ? "【強度 N.G】" : "強度検討",
        title3: "",
        date: getTodayLocalIsoDate(),
      });
      setIsSavedToDb(false);
      setProjectFetchError("");
      return true;
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const errMsg =
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail.map((d) => d?.msg || "Invalid request").join(", ")
            : err?.response?.data?.message ||
              err?.message ||
              "Failed to fetch project data from Salesforce.";
      setProjectFetchError(errMsg);
      return false;
    } finally {
      setIsFetchingProject(false);
    }
  };

  const handleChangeProjectField = (field, value) => {
    if (isSavedToDb) return;
    setProjectInfo((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleChangeCoverField = (field, value) => {
    if (isSavedToDb) return;
    if (field === "projectNo" || field === "historyNo") {
      setProjectInfo(null);
      setProjectFetchError("");
      setCoverInput((prev) => ({
        ...prev,
        [field]: value,
        requestSubject: "",
      }));
      return;
    }
    setCoverInput((prev) => ({ ...prev, [field]: value }));
  };

  const handleClearProject = () => {
    if (isSavedToDb) return;
    setProjectInfo(null);
    setCoverInput(EMPTY_COVER_INPUT);
    setIsSavedToDb(false);
    setProjectFetchError("");
    try {
      sessionStorage.removeItem(`${projectType}_salesforceProjectInfo`);
      sessionStorage.removeItem(`${projectType}_salesforceProjectSaved`);
      sessionStorage.removeItem(`${projectType}_coverInput`);
    } catch {}
  };

  // ─── 3. SCHEMATIC BRIDGE (Vector Schematic Engine) ──────────────────────────
  const schematicIframeRef = useRef(null);
  const [isSchematicEditorOpen, setIsSchematicEditorOpen] = useState(false);

  const {
    isReady: isSchematicReady,
    isGenerating: isSchematicGenerating,
    error: schematicError,
    schematicData,
    isBlocked: isSchematicBlocked,
    sendParameters: sendSchematicParameters,
    resetToDefault: resetSchematicToDefault,
    openEditor: openSchematicEditor,
    updateData: updateSchematicData,
  } = useSchematicBridge({
    iframeRef: schematicIframeRef,
    schematicUrl: DEFAULT_SCHEMATIC_URL,
    projectType,
    onApplied: () => {
      setIsSchematicEditorOpen(false);
    },
    onCancel: () => {
      setIsSchematicEditorOpen(false);
    },
  });

  const schematicParams = useMemo(() => {
    if (!hasCalculationResults) return null;
    return mapInputToSchematicParameters({
      poles: sessionSnapshot.poles,
      arms: sessionSnapshot.arms,
      directObjects: sessionSnapshot.directObjects,
      overheadWires: sessionSnapshot.overheadWires,
      condition: sessionSnapshot.condition,
      poleConfig: sessionSnapshot.poleConfig,
      groundPosition: sessionSnapshot.activeGroundPosition,
      taperPoleStandard: sessionSnapshot.taperPoleStandard,
    });
  }, [hasCalculationResults, sessionSnapshot]);

  // Tandai apakah halaman ini baru saja dibuka dari kalkulasi baru
  const pendingFreshCalcRef = useRef(Boolean(location.state?.justCalculated));
  const hasTriggeredSchematicRef = useRef(false);

  useEffect(() => {
    if (location.state?.justCalculated) {
      pendingFreshCalcRef.current = true;
      hasTriggeredSchematicRef.current = false;
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state?.justCalculated, location.pathname, navigate]);

  useEffect(() => {
    if (
      !hasCalculationResults ||
      !schematicParams ||
      !isSchematicReady ||
      !schematicParams.isSupported ||
      hasTriggeredSchematicRef.current
    ) {
      return;
    }

    const hasCachedSvg = Boolean(
      schematicData?.generatedSvg || schematicData?.editedSvg,
    );
    const sameStandardId =
      Boolean(schematicData?.standardId) &&
      schematicData.standardId === schematicParams.standardId;

    const isFreshCalculation = pendingFreshCalcRef.current;
    const needsRender = isFreshCalculation || !hasCachedSvg || !sameStandardId;

    if (!needsRender) {
      hasTriggeredSchematicRef.current = true;
      return;
    }

    hasTriggeredSchematicRef.current = true;
    pendingFreshCalcRef.current = false;

    sendSchematicParameters(schematicParams.payload, {
      standardId: schematicParams.standardId,
      replaceManualEdit: isFreshCalculation,
    });
  }, [
    hasCalculationResults,
    isSchematicReady,
    schematicParams,
    schematicData?.generatedSvg,
    schematicData?.editedSvg,
    schematicData?.standardId,
    sendSchematicParameters,
  ]);

  const handleEditSchematic = useCallback(() => {
    setIsSchematicEditorOpen(true);
    openSchematicEditor();
  }, [openSchematicEditor]);

  const handleRegenerateSchematic = useCallback(() => {
    if (schematicParams) {
      resetSchematicToDefault(schematicParams.payload, {
        standardId: schematicParams.standardId,
      });
    }
  }, [resetSchematicToDefault, schematicParams]);

  const previewSchematicSvg =
    schematicData?.editedSvg || schematicData?.generatedSvg || "";

  // Close the calculation-required modal on Escape
  useEffect(() => {
    if (!showCalcRequiredModal) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowCalcRequiredModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCalcRequiredModal]);

  // ─── 4. GENERATE REPORT HANDLER ─────────────────────────────────────────────
  const isReadyToReport = Boolean(hasCalculationResults && !isResultsStale);

  const handleGenerateReport = async () => {
    if (report.isGeneratingReport) return;
    if (!hasCalculationResults || isResultsStale) {
      setShowCalcRequiredModal(true);
      return;
    }

    const coverOverride = buildReportCoverFromProjectInfo(projectInfo, {
      isNG: isCalculationNG,
      isSavedToDb,
      coverInput,
    });

    await report.makeReport({
      isCalculated: true,
      coverOverride,
      showToast: (msg, toastType) => setToast({ message: msg, type: toastType }),
    });
  };

  // Route guard: jika belum ada hasil kalkulasi, arahkan kembali ke halaman Calculation
  if (!hasCalculationResults) {
    return <Navigate to="/project-tools/structural" replace />;
  }

  const calculationKey = Number(location.state?.calcTimestamp || 1);

  return (
    <div className="w-full max-w-[1440px] mx-auto pt-0 pb-24 sm:pb-8">
      <Helmet>
        <title>Calculation Result | Pole Calculation</title>
      </Helmet>

      {/* ── TOP NAVIGATION BAR: Back to Calculation ── */}
      <div className="mb-6 pb-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/project-tools/structural")}
          className="h-10 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded shadow-sm transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer font-medium"
          title="Back to Calculation"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to Calculation</span>
        </button>
      </div>

      {/* ── SAVED & LOCKED BANNER ── */}
      {isSavedToDb && projectInfo && (
        <div className="mb-5 px-4 py-3 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs md:text-sm flex items-start gap-2.5 shadow-2xs">
          <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">
              Saved &amp; Locked to Project{" "}
              <span className="font-mono">
                {projectInfo.projectNo}
                {projectInfo.historyNo ? `-${projectInfo.historyNo}` : ""}
              </span>
              .
            </span>{" "}
            This calculation draft has been saved to the database. All
            parameters are now read-only.
          </div>
        </div>
      )}

      {/* ── STALE INPUT WARNING BANNER (if user modified inputs without recalculating) ── */}
      {isResultsStale && (
        <div className="mb-5 px-4 py-3 rounded border border-amber-200 bg-amber-50 text-amber-900 text-xs md:text-sm flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Input values have changed since this calculation. Please return to{" "}
              <span className="font-semibold">Calculation</span> and click{" "}
              <span className="font-semibold">Recalculate Results</span> before
              generating the report.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/project-tools/structural")}
            className="px-3.5 py-1.5 rounded text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer shrink-0"
          >
            Back to Recalculate
          </button>
        </div>
      )}

      {/* ── MAIN RESULT SECTIONS ── */}
      <div id="calculation-results-section" className="space-y-[30px]">
        {/* 1. Calculation Results Table */}
        <ResultsTableView
          results={sessionSnapshot.results}
          display={sessionSnapshot.displayResult}
          calculationKey={calculationKey}
        />

        {/* 2. Salesforce Data & Report Cover Card */}
        <ProjectInformationCard
          sectionRef={projectInfoRef}
          projectInfo={projectInfo}
          coverInput={coverInput}
          isFetching={isFetchingProject}
          fetchError={projectFetchError}
          isSavedToDb={isSavedToDb}
          highlight={highlightSalesforceCard}
          onFetchProject={handleFetchProject}
          onChangeField={handleChangeProjectField}
          onChangeCoverField={handleChangeCoverField}
          onClearProject={handleClearProject}
          onClearFetchError={() => setProjectFetchError("")}
        />

        {/* 3. Action Button: Generate Report */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={report.isGeneratingReport}
            aria-disabled={!isReadyToReport}
            className={`px-6 py-2.5 rounded text-xs md:text-sm font-medium transition-all flex items-center gap-2 shadow-sm ${
              isReadyToReport && !report.isGeneratingReport
                ? "bg-[#0d3b66] text-white hover:bg-[#0a2e50] cursor-pointer"
                : report.isGeneratingReport
                  ? "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed"
                  : "bg-gray-200 text-gray-500 border border-gray-300 hover:bg-gray-200/80 cursor-pointer"
            }`}
            title={
              isResultsStale
                ? "Input values have changed. Please recalculate results first."
                : "Generate Report"
            }
          >
            {report.isGeneratingReport ? (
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

        {/* 4. Schematic Preview Card */}
        <SchematicPreviewCard
          svg={previewSchematicSvg}
          isGenerating={isSchematicGenerating}
          isReady={isSchematicReady}
          isSupported={schematicParams?.isSupported ?? true}
          unsupportedMessage={schematicParams?.unsupportedReason}
          error={schematicError}
          onRetry={handleRegenerateSchematic}
        />
      </div>

      {/* Floating Prompt if manual SVG edit is preserved after new calculation */}
      {isSchematicBlocked && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-white border border-amber-300 rounded-md shadow-xl p-4 flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-gray-700">
              <p className="font-semibold text-gray-900 mb-1">
                Manual Edits Preserved
              </p>
              <p>
                Previous manual SVG edits were kept. Would you like to overwrite
                them with the new calculation parameters?
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-100">
            <button
              type="button"
              onClick={() => updateSchematicData({ isBlocked: false })}
              className="px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              Keep Manual Edits
            </button>
            <button
              type="button"
              onClick={() => {
                if (schematicParams) {
                  sendSchematicParameters(schematicParams.payload, {
                    standardId: schematicParams.standardId,
                    replaceManualEdit: true,
                  });
                }
              }}
              className="px-3 py-1.5 text-xs font-medium text-white bg-[#0d3b66] hover:bg-[#0a2e50] rounded transition-colors shadow-xs cursor-pointer"
            >
              Overwrite &amp; Apply
            </button>
          </div>
        </div>
      )}

      {/* Hidden Schematic Engine Iframe & Modal Editor */}
      <SchematicEditorModal
        isOpen={isSchematicEditorOpen}
        onClose={() => setIsSchematicEditorOpen(false)}
        iframeRef={schematicIframeRef}
        schematicUrl={DEFAULT_SCHEMATIC_URL}
        onOpenEditor={openSchematicEditor}
        onReset={handleRegenerateSchematic}
        isEdited={Boolean(schematicData?.editedSvg)}
      />

      {/* Modals & Toasts */}
      <ToastModal toast={toast} onClose={() => setToast(null)} />
      <ReportLoadingModal open={report.isGeneratingReport} />
      <ReportErrorModal
        open={Boolean(report.reportError)}
        onClose={report.clearReportError}
        title={report.reportError?.title}
        message={report.reportError?.message}
        details={report.reportError?.details}
        status={report.reportError?.status}
        onRetry={handleGenerateReport}
      />

      {/* Recalculation Required Modal */}
      {createPortal(
        <AnimatePresence>
          {showCalcRequiredModal && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setShowCalcRequiredModal(false)}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full max-w-[420px] bg-white rounded-md border border-slate-200/80 shadow-[0_24px_50px_-12px_rgba(15,23,42,0.18)] p-6 sm:p-7"
              >
                <button
                  type="button"
                  onClick={() => setShowCalcRequiredModal(false)}
                  aria-label="Close"
                  className="absolute top-3.5 right-3.5 p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 mb-4 rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center">
                    <Calculator className="w-7 h-7 text-amber-500" />
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">
                    Recalculation Required
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6">
                    Input values have changed since the last calculation. Please
                    return to the{" "}
                    <span className="font-medium text-slate-800">
                      Calculation
                    </span>{" "}
                    page and recalculate before generating the report.
                  </p>
                  <div className="flex items-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => setShowCalcRequiredModal(false)}
                      className="flex-1 px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCalcRequiredModal(false);
                        navigate("/project-tools/structural");
                      }}
                      className="flex-[1.4] px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Go to Calculation
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
