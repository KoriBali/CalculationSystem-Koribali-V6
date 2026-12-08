import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import LightingPoleReport from "../templates/lighting-pole/LightingPoleReport";

import { clearCalculationSession } from "../../../calculations/utils";
import {
  ArrowLeft,
  Download,
  FileText,
  FileEdit,
  AlertCircle,
  Calculator,
  SendHorizontal,
  Save,
  CheckCircle2,
  Database,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { EmptyReport } from "../../../../assets/icon";
import { ConfirmSaveDatabaseModal } from "../../../calculations/components/modals/ConfirmSaveDatabaseModal";
import {
  activeDraftRequestPath,
  submitCaseForCheck,
} from "../../../calculations/utils/requestCases";
import { SchematicEditorModal } from "../../../calculations/components/schematic/SchematicEditorModal";
import {
  useSchematicBridge,
  DEFAULT_SCHEMATIC_URL,
} from "../../../calculations/hooks/useSchematicBridge";
import {
  getStandardPoleSchematicParameters,
  mapInputToSchematicParameters,
} from "../../../calculations/utils/standardPoleSchematicMapper";
import { normalizeCover } from "../../utils/reportFormatters";
import {
  getDraftData,
  deserializeWorkingSession,
  saveWorkingSessionToDraft,
  clearActiveDraftId,
  resolveRequestIdForCase,
} from "../../../calculations/utils/coreLogic";
import { CoverFormModal } from "../../../calculations/components/modals/CoverFormModal";
import { SaveDraftProjectModal } from "../../../calculations/components/modals/SaveDraftProjectModal";
import { ToastModal } from "../../../calculations/components/modals/ToastModal";
import { useReadOnly } from "../../../calculations/contexts/ReadOnlyContext";
import { getUser } from "../../../../utils/auth";
import { findRequestOfCase } from "../../../calculations/data/requestStore";
import {
  resolveDesignStandardCode,
  resolveDesignStandardId,
  mapCalculationStepPoles,
  mapCalculationDirectObjects,
  mapCalculationOverheadWires,
  mapCalculationArms,
  calculateEvaluatedPositionsM,
  calculateEvaluatedPositionM,
} from "../../../calculations/utils/requestPayloadMapper";
import {
  getMasterDesignStandards,
  getMasterMaterials,
} from "../../../calculations/services/masterDataService";

import STANDARD_POLE_DATA from "../../../calculations/data/specStandardPole.json";
import {
  getCaseRuns,
  getCaseRunReport,
  getCaseReport,
  getReportHeader,
  saveReportHeader,
  buildReportHeaderPayload,
  normalizeReportHeaderResponse,
  getCalculationDraft,
  previewProjectToolsReport,
} from "../../../calculations/services/requestService";
import {
  getPoleStandardData,
  resolveStandardHeightId,
} from "../../../calculations/services/poleStandardService";
import { ReportLoadingModal } from "../modals/ReportLoadingModal";
import { ReportErrorModal } from "../modals/ReportErrorModal";
import { CoverFieldEditModal } from "../modals/CoverFieldEditModal";
import {
  saveProjectCalculationToDb,
  saveProjectReportHeader,
} from "../../../calculations/services/salesforceProjectService";
import { forgetProjectToolsPath } from "../../../calculations/utils/requestsLastPath";

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export function ReportView() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  const isProjectTools = location.pathname.startsWith("/project-tools");
  const projectType =
    params.type || sessionStorage.getItem("projectType") || "lighting-project";
  const draftId = isProjectTools
    ? null
    : params.draftId ||
      sessionStorage.getItem(`${projectType}_active_draft_id`);

  // If opened via /requests/:type/:draftId/report, ensure draft data is restored to session
  useEffect(() => {
    let active = true;
    if (params.type && params.draftId) {
      sessionStorage.setItem("projectType", params.type);
      sessionStorage.setItem(`${params.type}_active_draft_id`, params.draftId);
      const draftData = getDraftData(params.type, params.draftId);
      if (draftData) {
        deserializeWorkingSession(params.type, draftData);
      } else {
        (async () => {
          try {
            const reqId = await resolveRequestIdForCase(params.draftId);
            if (reqId) {
              const serverDraft = await getCalculationDraft(
                reqId,
                params.draftId,
              );
              if (serverDraft && active) {
                deserializeWorkingSession(params.type, serverDraft);
                sessionStorage.setItem(
                  `${params.type}_draft_data_${params.draftId}`,
                  JSON.stringify(serverDraft),
                );
              }
            }
          } catch {}
        })();
      }
    }
    return () => {
      active = false;
    };
  }, [params.type, params.draftId]);

  const [officialReportFromApi, setOfficialReportFromApi] = useState(null);
  const [serverCover, setServerCover] = useState(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState(null);

  // ── Load report data ──
  // Prioritize route state (fresh navigation), fallback to sessionStorage snapshot (reload),
  // fallback to draft data snapshot, fallback to dummy simulation payload if no draftId specified.
  const storedSnapshot = useMemo(() => {
    try {
      let snap = location.state || null;
      if (!snap) {
        const sessionSnap = sessionStorage.getItem(
          `${projectType}_reportSnapshot`,
        );
        if (sessionSnap) snap = JSON.parse(sessionSnap);
      }
      if (!snap && draftId) {
        const draftData = getDraftData(projectType, draftId);
        if (draftData?.reportSnapshot) {
          snap =
            typeof draftData.reportSnapshot === "string"
              ? JSON.parse(draftData.reportSnapshot)
              : draftData.reportSnapshot;
        }
      }
      if (!snap && isProjectTools) {
        const results = JSON.parse(
          sessionStorage.getItem(`${projectType}_results`) || "[]",
        );
        if (results && results.length > 0) {
          snap = {
            results,
            resultsDo: JSON.parse(
              sessionStorage.getItem(`${projectType}_resultsDo`) || "[]",
            ),
            resultsOhw: JSON.parse(
              sessionStorage.getItem(`${projectType}_resultsOhw`) || "[]",
            ),
            resultsArm: JSON.parse(
              sessionStorage.getItem(`${projectType}_resultsArm`) || "[]",
            ),
            condition: JSON.parse(
              sessionStorage.getItem(`${projectType}_condition`) || "{}",
            ),
            poleConfig: JSON.parse(
              sessionStorage.getItem(`${projectType}_poleConfig`) || "{}",
            ),
            taperPoleStandard: JSON.parse(
              sessionStorage.getItem(`${projectType}_taperPoleStandard`) ||
                "null",
            ),
            cover: JSON.parse(
              sessionStorage.getItem(`${projectType}_cover`) || "{}",
            ),
            calculatedOp: JSON.parse(
              sessionStorage.getItem(`${projectType}_calculatedOp`) || "{}",
            ),
            calculatedBaseplate: JSON.parse(
              sessionStorage.getItem(`${projectType}_calculatedBaseplate`) ||
                "{}",
            ),
            calculatedFoundation: JSON.parse(
              sessionStorage.getItem(`${projectType}_calculatedFoundation`) ||
                "{}",
            ),
          };
        }
      }
      return snap;
    } catch {
      return location.state || null;
    }
  }, [location.state, projectType, draftId]);

  const hasFetchedRef = useRef(false);

  // Auto-fetch official calculation report from backend if missing (e.g. reload or direct URL)
  const fetchOfficialReport = useCallback(
    async (isRetry = false) => {
      // If we already have official report from snapshot or state, no need to fetch
      if (
        storedSnapshot?.officialReport ||
        (officialReportFromApi && !isRetry)
      ) {
        return;
      }
      // If already fetched and not a manual retry, prevent duplicate calls
      if (hasFetchedRef.current && !isRetry) {
        return;
      }
      if (!draftId) {
        if (isProjectTools) {
          try {
            hasFetchedRef.current = true;
            setIsLoadingReport(true);
            setReportError(null);

            const storedCond = JSON.parse(
              sessionStorage.getItem(`${projectType}_condition`) || "{}",
            );
            const storedTaper = JSON.parse(
              sessionStorage.getItem(`${projectType}_taperPoleStandard`) ||
                "{}",
            );
            const isStandard = storedCond?.poleType === "standard";
            let poleHeightId = isStandard
              ? storedTaper?.poleStandardHeightId
              : null;
            if (isStandard && !poleHeightId) {
              try {
                const poleStandards = await getPoleStandardData();
                const stdCode = storedTaper?.poleType;
                const entry = poleStandards?.find(
                  (item) =>
                    item.name?.toUpperCase().includes(`(${stdCode})`) ||
                    item.name === stdCode,
                );
                const rawH = Number(storedTaper?.height);
                const mH = rawH > 100 ? rawH / 1000 : rawH;
                const targetMm = Math.round(mH * 1000);
                const matchedH = entry?.poleStandardHeights?.find(
                  (h) => Math.abs(Number(h.height) - targetMm) < 50,
                );
                if (matchedH?.id) {
                  poleHeightId = matchedH.id;
                }
              } catch (err) {
                console.warn(
                  "Could not resolve poleStandardHeightId from master data:",
                  err,
                );
              }
            }

            if (!isStandard || poleHeightId) {
              const std = String(
                storedCond?.designStandard || storedCond?.standard || "",
              ).toLowerCase();
              const isOldJil =
                (std.includes("jil") ||
                  std.includes("lighting") ||
                  std === "old_lighting_pole" ||
                  std === "old_jil" ||
                  std === "jil") &&
                !std.includes("new");

              let designStandardId = storedCond?.designStandardId;
              if (!designStandardId) {
                const standardsList = await getMasterDesignStandards();
                designStandardId = resolveDesignStandardId(
                  storedCond?.designStandard || storedCond?.standard,
                  standardsList,
                );
              }
              if (!designStandardId) {
                console.warn(
                  "[ReportView] Could not resolve designStandardId from master data.",
                );
                return;
              }

              const storedPoleConfig = JSON.parse(
                sessionStorage.getItem(`${projectType}_poleConfig`) || "{}",
              );
              const lowestHeight =
                storedPoleConfig?.lowestHeight !== undefined &&
                storedPoleConfig?.lowestHeight !== ""
                  ? storedPoleConfig.lowestHeight
                  : "0";

              const lowestHeightNum = Number(lowestHeight);
              const groundPosition = isStandard
                ? storedTaper?.installationPole === "embedment" ||
                  storedCond?.groundPosition === "embedment"
                  ? "embedment"
                  : storedTaper?.groundPosition === "underGL" ||
                      storedTaper?.groundPosition === "under_gl"
                    ? "under_gl"
                    : "on_gl"
                : lowestHeightNum < 0
                  ? "under_gl"
                  : "on_gl";

              const rawDoList = JSON.parse(
                sessionStorage.getItem(`${projectType}_directObjects`) || "[]",
              );
              const calcDirectObjects = mapCalculationDirectObjects(
                rawDoList,
                isOldJil,
              );

              const rawOhwList = JSON.parse(
                sessionStorage.getItem(`${projectType}_overheadWires`) || "[]",
              );
              const rawArmsList = JSON.parse(
                sessionStorage.getItem(`${projectType}_arms`) || "[]",
              );
              const rawPolesList = JSON.parse(
                sessionStorage.getItem(`${projectType}_poles`) || "[]",
              );
              const materialsList = await getMasterMaterials();
              const calcStepPoles = mapCalculationStepPoles(
                rawPolesList,
                materialsList,
              );

              const poleStandardType = isStandard
                ? storedTaper?.poleType || storedCond?.taperPoleType || ""
                : "";

              const evaluatedPositionsM = calculateEvaluatedPositionsM({
                isStandard,
                poleStandardType,
                poles: rawPolesList,
                lowestHeight,
              });

              const embedmentLengthMm =
                isStandard &&
                (storedTaper?.installationPole === "embedment" ||
                  storedCond?.groundPosition === "embedment") &&
                storedTaper?.embedmentLength
                  ? Number(storedTaper.embedmentLength)
                  : null;

              if (isStandard && poleStandardType) {
                const nominalH =
                  storedTaper?.height ||
                  storedCond?.height ||
                  (rawPolesList?.[0]?.zHeight
                    ? Number(rawPolesList[0].zHeight) / 1000
                    : null);
                const dynamicId = await resolveStandardHeightId({
                  poleType: poleStandardType,
                  nominalHeight: nominalH,
                  isUnderGL: groundPosition === "under_gl",
                });
                if (dynamicId) {
                  poleHeightId = dynamicId;
                }
              }

              const toolPayload = {
                conditions: {
                  designStandardId,
                  designStandard:
                    storedCond.designStandard ||
                    storedCond.standard ||
                    "standard",
                  windSpeed: Number(
                    storedCond?.designWindSpeed ?? storedCond?.windSpeed ?? 60,
                  ),
                  airDensity: Number(
                    storedCond?.designAirDensity ??
                      storedCond?.airDensity ??
                      1.23,
                  ),
                  horizontalAcceleration: storedCond?.horizontalAcceleration
                    ? Number(storedCond.horizontalAcceleration)
                    : null,
                  responseRatio: storedCond?.responseRatio
                    ? Number(storedCond.responseRatio)
                    : null,
                },
                input: {
                  ...(isStandard && poleHeightId
                    ? { poleStandardHeightId: poleHeightId }
                    : {}),
                  stepPoles: calcStepPoles,
                  evaluatedPositionsM,
                  directObjects: calcDirectObjects,
                  overheadWires: mapCalculationOverheadWires(rawOhwList),
                  arms: mapCalculationArms(
                    rawArmsList,
                    materialsList,
                    isOldJil,
                  ),
                  groundPosition,
                  ...(isStandard && embedmentLengthMm !== null
                    ? { embedmentLengthMm }
                    : {}),
                },
              };

              const rep = await previewProjectToolsReport(toolPayload);
              const resolvedOfficial = rep?.data || rep;
              if (
                resolvedOfficial &&
                (resolvedOfficial.sections ||
                  resolvedOfficial.template ||
                  resolvedOfficial.geometry)
              ) {
                setOfficialReportFromApi(resolvedOfficial);
                try {
                  const existingSnap = JSON.parse(
                    sessionStorage.getItem(`${projectType}_reportSnapshot`) ||
                      "{}",
                  );
                  sessionStorage.setItem(
                    `${projectType}_reportSnapshot`,
                    JSON.stringify({
                      ...existingSnap,
                      officialReport: resolvedOfficial,
                    }),
                  );
                } catch {}
              } else if (rep) {
                setOfficialReportFromApi(rep);
              }
            }
          } catch (ptErr) {
            console.error("fetchOfficialReport project tools error:", ptErr);
            const status =
              ptErr?.response?.status ||
              (ptErr?.response ? "HTTP Error" : "Network Error");
            const respData = ptErr?.response?.data;
            const detailMessage =
              typeof respData?.detail === "string"
                ? respData.detail
                : respData?.message ||
                  ptErr?.message ||
                  "Failed to load calculation report data from server.";
            setReportError({
              title:
                status === 422
                  ? "Report Validation Failed (HTTP 422)"
                  : "Unable to Load Report Data",
              message: detailMessage,
              details: respData || ptErr?.message,
              status,
            });
          } finally {
            setIsLoadingReport(false);
          }
        }
        return;
      }

      const foundReq = findRequestOfCase(draftId);
      let reqId =
        foundReq?.request?.id || sessionStorage.getItem("active_request_id");
      if (!reqId) {
        reqId = await resolveRequestIdForCase(draftId);
      }
      if (!reqId) return;

      hasFetchedRef.current = true;
      setIsLoadingReport(true);
      setReportError(null);

      try {
        const caseRunKey = `${projectType}_${draftId}_latest_run_id`;
        let runId =
          sessionStorage.getItem(caseRunKey) ||
          sessionStorage.getItem(`${projectType}_latest_run_id`);

        // Always query server runs to ensure we target the latest official calculation run
        const runsRes = await getCaseRuns(reqId, draftId).catch((err) => {
          console.warn("Failed to get case runs from server:", err);
          return null;
        });
        const runs = Array.isArray(runsRes)
          ? runsRes
          : runsRes?.items || runsRes?.runs || [];

        if (runs.length > 0) {
          const hasTimestamps = runs.some(
            (r) => r.createdAt || r.created_at || r.runAt || r.run_at,
          );
          let newestRun = null;
          if (hasTimestamps) {
            const sortedRuns = [...runs].sort((a, b) => {
              const timeA = new Date(
                a.createdAt || a.created_at || a.runAt || a.run_at || 0,
              ).getTime();
              const timeB = new Date(
                b.createdAt || b.created_at || b.runAt || b.run_at || 0,
              ).getTime();
              return timeB - timeA;
            });
            newestRun = sortedRuns[0];
          } else {
            // In API responses without timestamps, the last element is the newest run
            newestRun = runs[runs.length - 1];
          }

          if (newestRun?.id) {
            runId = newestRun.id;
            sessionStorage.setItem(caseRunKey, runId);
            sessionStorage.setItem(`${projectType}_latest_run_id`, runId);
          }
        } else if (!runId) {
          runId = sessionStorage.getItem(`${projectType}_latest_run_id`);
        }

        let rep = null;
        if (runId) {
          try {
            rep = await getCaseRunReport(reqId, draftId, runId);
          } catch (runErr) {
            console.warn("getCaseRunReport fallback:", runErr?.message);
          }
        }
        if (!rep) {
          try {
            rep = await getCaseReport(reqId, draftId);
          } catch (dErr) {
            console.debug("getCaseReport direct fallback:", dErr?.message);
          }
        }
        if (rep) {
          setOfficialReportFromApi(rep);
        }

        // Fetch server report header in parallel
        try {
          const headerData = await getReportHeader(reqId, draftId);
          if (headerData) {
            setServerCover(normalizeReportHeaderResponse(headerData));
          }
        } catch (hErr) {
          console.debug(
            "[fetchOfficialReport] getReportHeader error:",
            hErr?.message,
          );
        }
      } catch (err) {
        console.warn("Auto-fetch official report error in ReportView:", err);
        const status =
          err?.response?.status ||
          (err?.response ? "HTTP Error" : "Network Error");
        const detailMsg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load official report from the backend server.";
        setReportError({
          title:
            status === 422
              ? "Report Validation Failed (HTTP 422)"
              : "Unable to Load Report",
          message:
            typeof detailMsg === "string"
              ? detailMsg
              : "The server could not provide report data for this calculation.",
          details: err?.response?.data || err?.message || err,
          status,
        });
      } finally {
        setIsLoadingReport(false);
      }
    },
    [draftId, projectType, Boolean(storedSnapshot?.officialReport)],
  );

  useEffect(() => {
    if (
      !storedSnapshot?.officialReport &&
      !officialReportFromApi &&
      !hasFetchedRef.current
    ) {
      fetchOfficialReport();
    }
  }, [
    fetchOfficialReport,
    storedSnapshot?.officialReport,
    officialReportFromApi,
  ]);

  const handleRetryFetch = useCallback(() => {
    fetchOfficialReport(true);
  }, [fetchOfficialReport]);

  const reportData = useMemo(() => {
    let storedPole = null;
    try {
      storedPole = JSON.parse(
        sessionStorage.getItem(`${projectType}_taperPoleStandard`) || "null",
      );
    } catch {
      storedPole = null;
    }

    if (storedSnapshot && storedSnapshot.results?.length > 0) {
      // Check if this is a straight pole standard or custom pole
      const isStraight =
        storedSnapshot?.poleTypeStandard === "straight" ||
        storedSnapshot?.condition?.poleTypeStandard === "straight" ||
        storedSnapshot?.condition?.standardPoleType === "straight" ||
        Boolean(storedSnapshot?.straightPoleStandard);

      // Check if user selected or changed the pole standard in the form
      const isPoleChanged =
        !isStraight &&
        Boolean(
          storedPole?.poleType &&
          (storedSnapshot?.condition?.standardPoleType !==
            storedPole.poleType ||
            storedSnapshot?.taperPoleStandard?.poleType !==
              storedPole.poleType ||
            storedSnapshot?.taperPoleStandard?.groundPosition !==
              storedPole.groundPosition ||
            String(storedSnapshot?.taperPoleStandard?.height || "") !==
              String(storedPole?.height || "")),
        );

      return storedSnapshot;
    }

    return null;
  }, [storedSnapshot]);

  const num = (v, fallback = 0) => {
    if (v === undefined || v === null || v === "") return fallback;
    const n = Number(v);
    return isNaN(n) ? fallback : n;
  };

  const effectiveOfficialReport =
    reportData?.officialReport || officialReportFromApi;

  // ── Schematic setup (Standard Pole IA, IS, LA, LS, TA, TS & Standard Straight) ──
  const taperPoleStandard = useMemo(() => {
    if (reportData?.taperPoleStandard) return reportData.taperPoleStandard;
    try {
      return (
        JSON.parse(
          sessionStorage.getItem(`${projectType}_taperPoleStandard`) || "null",
        ) || {}
      );
    } catch {
      return {};
    }
  }, [reportData, projectType]);

  const standardSpecPoles = useMemo(() => {
    try {
      const dataTaper =
        STANDARD_POLE_DATA?.tapered || STANDARD_POLE_DATA?.taper || {};
      const poleType = (taperPoleStandard?.poleType || "IA").toUpperCase();
      const rawGroundPos =
        taperPoleStandard?.groundPosition ||
        condition?.groundPosition ||
        "onGL";
      const groundPos =
        taperPoleStandard?.installationPole === "embedment" ||
        condition?.installationPole === "embedment" ||
        rawGroundPos === "embedment" ||
        rawGroundPos === "under_gl" ||
        rawGroundPos === "underGL"
          ? "underGL"
          : "onGL";
      const heightKey = String(taperPoleStandard?.height || "10");
      const rawH = Number(heightKey);
      const mH = rawH > 100 ? rawH / 1000 : rawH;
      const hKey = String(Math.round(mH * 10) / 10);
      const isTypeWith100 = poleType !== "IS" && poleType !== "IA";
      const nominalKey = isTypeWith100
        ? String(Math.round((Number(hKey) - 0.1) * 10) / 10)
        : String(Math.round((Number(hKey) + 0.1) * 10) / 10);

      const group = dataTaper?.[poleType]?.[groundPos] || {};
      const selected =
        group[heightKey] ||
        group[hKey] ||
        group[nominalKey] ||
        dataTaper?.["IA"]?.["onGL"]?.["10"] ||
        {};
      return selected?.poles || [];
    } catch {
      return [];
    }
  }, [taperPoleStandard]);

  const straightPoleStandard = useMemo(() => {
    if (reportData?.straightPoleStandard)
      return reportData.straightPoleStandard;
    try {
      return (
        JSON.parse(
          sessionStorage.getItem(`${projectType}_straightPoleStandard`) ||
            "null",
        ) || {}
      );
    } catch {
      return {};
    }
  }, [reportData, projectType]);

  // ── Normalize results to ensure all numeric fields are numbers ──
  const results = useMemo(() => {
    const official = effectiveOfficialReport;
    const isOldJil = (() => {
      const std = String(
        reportData?.condition?.designStandard ||
          reportData?.condition?.standard ||
          "",
      ).toLowerCase();
      return (
        (std.includes("jil") ||
          std.includes("lighting") ||
          std === "old_lighting_pole" ||
          std === "old_jil" ||
          std === "jil") &&
        !std.includes("new")
      );
    })();

    const rawList =
      official?.specifications && official.specifications.length > 0
        ? official.specifications
        : official?.sections && official.sections.length > 0
          ? official.sections
          : official?.geometry?.stepPoles &&
              official.geometry.stepPoles.length > 0
            ? official.geometry.stepPoles.map((sp, idx) => ({
                name: sp.name || `Pole ${idx + 1}`,
                material:
                  (typeof sp.material === "object"
                    ? sp.material?.name
                    : sp.material) ||
                  sp.materialName ||
                  "STK400",
                lowerDiameter:
                  sp.diameterLowerMm || sp.lowerDiameterMm || sp.lowerDiameter,
                upperDiameter:
                  sp.diameterUpperMm || sp.upperDiameterMm || sp.upperDiameter,
                lowerThickness:
                  sp.thicknessLowerMm || sp.thicknessMm || sp.lowerThickness,
                upperThickness:
                  sp.thicknessUpperMm ||
                  sp.upperThicknessMm ||
                  sp.thicknessMm ||
                  sp.upperThickness,
                sectionModulus: sp.sectionModulusCm3 || sp.sectionModulus,
                momentInertia: sp.momentOfInertiaCm4 || sp.momentInertia,
                radiusGyration: sp.radiusOfGyrationCm || sp.radiusGyration,
                sectionArea:
                  sp.crossSectionAreaCm2 ||
                  sp.crossSectionalAreaCm2 ||
                  sp.crossSectionArea ||
                  sp.sectionArea,
                crossSectionArea:
                  sp.crossSectionAreaCm2 ||
                  sp.crossSectionalAreaCm2 ||
                  sp.crossSectionArea ||
                  sp.sectionArea,
                unitWeightKgM: sp.unitWeightKgM || sp.unitWeight,
                zHeight: sp.zHeightMm || sp.zHeight,
                heightSection: sp.lengthMm || sp.heightSection,
                bendingMoment: sp.bendingMoment,
                shearStress: sp.shearStress,
                bendingStress: sp.bendingStress,
                combinedStress: sp.combinedStress,
                safetyRatio: sp.safetyRatio || sp.safetyFactor,
              }))
            : standardSpecPoles &&
                standardSpecPoles.length > (reportData?.results?.length || 0)
              ? standardSpecPoles.map((sp, idx) => ({
                  ...(reportData?.results?.[idx] || {}),
                  ...sp,
                  lowerDiameter: Number(sp.lowerDiameter || 0),
                  lowerThickness: Number(sp.lowerThickness || 0),
                  sectionModulus: Number(sp.sectionModulus || 0),
                  momentInertia: Number(sp.momentInertia || 0),
                  radiusGyration: Number(sp.radiusGyration || 0),
                  sectionArea: Number(sp.sectionArea || 0),
                  crossSectionArea: Number(sp.sectionArea || 0),
                  unitWeightKgM: Number(sp.unitWeight || 0),
                }))
              : reportData?.results || [];

    if (isOldJil) {
      // Untuk Old JIL: Data murni apa adanya dari backend tanpa default angka dummy
      // Namun bila backend officialReport belum tiba/null, fallback ke spesifikasi standar pole agar tidak blank
      return rawList.map((r, idx) => {
        if (!r) return {};
        const isArmRow = r.kind === "arm";
        // For arm rows, specPole/sectionItem lookup is for poles only (by pole index), skip for arms
        const sectionItem = !isArmRow
          ? official?.sections?.[idx] || null
          : null;
        const specPole = !isArmRow ? standardSpecPoles?.[idx] || null : null;
        return {
          ...r,
          // Preserve kind so LightingPoleReportContent can split pole vs arm rows
          kind: r.kind || "pole",
          name:
            r.name ||
            r.poleName ||
            sectionItem?.poleName ||
            specPole?.name ||
            (isArmRow ? `アーム-${idx + 1}` : `Pole-${idx + 1}`),
          material:
            r.materialName ||
            r.material ||
            sectionItem?.materialName ||
            specPole?.material ||
            "STK400",
          // Arm rows may use r.diameter / r.thickness (from specStandardPole.json field names)
          lowerDiameter:
            r.diameterMm ??
            r.lowerDiameter ??
            r.diameter ??
            sectionItem?.diameterMm ??
            (specPole?.lowerDiameter ? Number(specPole.lowerDiameter) : null),
          lowerThickness:
            r.thicknessMm ??
            r.lowerThickness ??
            r.thickness ??
            sectionItem?.thicknessMm ??
            (specPole?.lowerThickness ? Number(specPole.lowerThickness) : null),
          sectionModulus:
            r.sectionModulusCm3 ??
            r.sectionModulus ??
            sectionItem?.sectionModulusCm3 ??
            (specPole?.sectionModulus ? Number(specPole.sectionModulus) : null),
          sectionModulusCm3:
            r.sectionModulusCm3 ??
            sectionItem?.sectionModulusCm3 ??
            (specPole?.sectionModulus ? Number(specPole.sectionModulus) : null),
          momentInertia:
            r.momentOfInertiaCm4 ??
            r.momentInertia ??
            (specPole?.momentInertia ? Number(specPole.momentInertia) : null),
          radiusGyration:
            r.radiusOfGyrationCm ??
            r.radiusGyration ??
            (specPole?.radiusGyration ? Number(specPole.radiusGyration) : null),
          sectionArea:
            r.crossSectionAreaCm2 ??
            r.crossSectionalAreaCm2 ??
            r.crossSectionArea ??
            r.sectionArea ??
            (specPole?.sectionArea ? Number(specPole.sectionArea) : null),
          crossSectionArea:
            r.crossSectionAreaCm2 ??
            r.crossSectionalAreaCm2 ??
            r.crossSectionArea ??
            r.sectionArea ??
            (specPole?.sectionArea ? Number(specPole.sectionArea) : null),
          fixLoad:
            r.unitWeightKgM ??
            r.unitWeight ??
            r.fixLoad ??
            (specPole?.unitWeight ? Number(specPole.unitWeight) : null),
        };
      });
    }

    return rawList.map((r, idx) => {
      if (!r) return {};
      const specPole = standardSpecPoles?.[idx] || null;
      return {
        ...r,
        lowerDiameter: num(r.lowerDiameter ?? specPole?.lowerDiameter, 165),
        upperDiameter: num(r.upperDiameter ?? specPole?.upperDiameter, 75),
        lowerThickness: num(r.lowerThickness ?? specPole?.lowerThickness, 4),
        upperThickness: num(r.upperThickness ?? specPole?.upperThickness, 4),
        sectionModulus: num(r.sectionModulus ?? specPole?.sectionModulus, 30),
        sectionArea: num(r.sectionArea ?? specPole?.sectionArea, 15),
        crossSectionArea: num(
          r.crossSectionArea || r.sectionArea || specPole?.sectionArea,
          15,
        ),
        momentInertia: num(r.momentInertia ?? specPole?.momentInertia, 100),
        radiusGyration: num(r.radiusGyration ?? specPole?.radiusGyration, 3.5),
        fixLoad: num(r.fixLoad ?? specPole?.unitWeight, 50),
        zHeight: num(r.zHeight ?? specPole?.zHeight, 10000),
        heightSection: num(r.heightSection, 1000),
        fb: num(r.fb, 120),
        stb: num(r.stb, 100),
        sts: num(r.sts, 85),
        stc: num(r.stc, 75),
        bendingMoment: num(r.bendingMoment, 1200 * (idx + 1)),
        shearStress: num(r.shearStress, 15),
        bendingStress: num(r.bendingStress, 55),
        combinedStress: num(r.combinedStress, 60),
        safetyRatio: num(r.safetyRatio, 0.65),
      };
    });
  }, [reportData, effectiveOfficialReport, standardSpecPoles]);

  const resultsDo = useMemo(() => {
    const isCustom =
      reportData?.condition?.poleType === "custom" ||
      reportData?.poleConfig?.poleType === "custom";
    const stdType = isCustom
      ? ""
      : String(
          reportData?.taperPoleStandard?.poleType ||
            taperPoleStandard?.poleType ||
            reportData?.condition?.standardPoleType ||
            "",
        ).toUpperCase();
    if (["LA", "LS", "TA", "TS"].includes(stdType)) {
      return [];
    }
    const rawDoList =
      Array.isArray(reportData?.resultsDo) && reportData.resultsDo.length > 0
        ? reportData.resultsDo
        : Array.isArray(reportData?.poleConfig?.directObjects) &&
            reportData.poleConfig.directObjects.length > 0
          ? reportData.poleConfig.directObjects
          : [];
    return rawDoList
      .filter((d) => d && d?.sourceType !== "arm")
      .map((d) => {
        return {
          ...d,
          name: d?.name || "Direct Object",
          weight: num(d?.weight, 0),
          fixLoad: num(d?.fixLoad ?? d?.weight, 0),
          frontArea: num(d?.frontArea, 0),
          sideArea: num(d?.sideArea, 0),
          cf: num(d?.cf, 1.0),
          windLoadAreaFront: num(d?.windLoadAreaFront, 0),
          windLoadAreaSide: num(d?.windLoadAreaSide, 0),
          zHeight: num(d?.zHeight, 0),
        };
      });
  }, [reportData, taperPoleStandard]);
  const resultsOhw = reportData?.resultsOhw || [];
  const resultsArm = reportData?.resultsArm || [];
  const [editedCover, setEditedCover] = useState(null);
  const [showEditCoverModal, setShowEditCoverModal] = useState(false);
  const [editingCoverField, setEditingCoverField] = useState(null);

  const sessionCover = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(`${projectType}_cover`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [projectType, editedCover]);

  const parentRequest = useMemo(() => {
    if (!draftId) return null;
    return findRequestOfCase(draftId)?.request || null;
  }, [draftId]);

  const cover = useMemo(() => {
    const hasValidTitles = (c) => {
      if (!c || typeof c !== "object") return false;
      return Boolean(
        (c.projectName && String(c.projectName).trim()) ||
        (c.title1 && String(c.title1).trim()) ||
        (c.calculationNumber && String(c.calculationNumber).trim()) ||
        (c.reportNumber && String(c.reportNumber).trim()) ||
        (c.title2 && String(c.title2).trim()) ||
        (c.coverTopText && String(c.coverTopText).trim()),
      );
    };

    // Candidates in priority order:
    // 1. editedCover (just edited in modal)
    // 2. sessionCover (user's input in current session)
    // 3. reportData.cover (snapshot when clicking Make Report)
    // 4. serverCover (from API getReportHeader, only if it has actual titles)
    // 5. officialReport cover (from backend calculation run)
    const validCandidate =
      (editedCover && hasValidTitles(editedCover) ? editedCover : null) ||
      (sessionCover && hasValidTitles(sessionCover) ? sessionCover : null) ||
      (reportData?.cover && hasValidTitles(reportData.cover)
        ? reportData.cover
        : null) ||
      (serverCover && hasValidTitles(serverCover) ? serverCover : null) ||
      (effectiveOfficialReport?.cover &&
      hasValidTitles(effectiveOfficialReport.cover)
        ? effectiveOfficialReport.cover
        : null) ||
      (effectiveOfficialReport?.reportHeader &&
      hasValidTitles(effectiveOfficialReport.reportHeader)
        ? effectiveOfficialReport.reportHeader
        : null) ||
      editedCover ||
      sessionCover ||
      reportData?.cover ||
      serverCover ||
      effectiveOfficialReport?.cover ||
      effectiveOfficialReport?.reportHeader ||
      {};

    const normalized = normalizeCover(validCandidate);

    // Smart fallback from parentRequest so project name and calculation number are never blank
    const fallbackProjName =
      parentRequest?.subject ||
      parentRequest?.fields?.projectName ||
      sessionCover?.projectName ||
      sessionCover?.title1 ||
      reportData?.cover?.projectName ||
      reportData?.cover?.title1 ||
      "";
    const fallbackCalcNo =
      parentRequest?.requestNo ||
      parentRequest?.fields?.requestNo ||
      parentRequest?.fields?.calcReportNo ||
      sessionCover?.calculationNumber ||
      sessionCover?.reportNumber ||
      "";
    const fallbackCompany =
      parentRequest?.fields?.companyName ||
      parentRequest?.companyName ||
      sessionCover?.companyName ||
      "";

    if (isProjectTools) {
      const src = editedCover || sessionCover || reportData?.cover || {};
      const pick = (key, fallback = "") =>
        src[key] !== undefined
          ? src[key]
          : sessionCover?.[key] !== undefined
            ? sessionCover[key]
            : reportData?.cover?.[key] !== undefined
              ? reportData.cover[key]
              : fallback;

      return {
        ...normalized,
        projectName: pick("projectName", ""),
        title1: pick("title1", pick("projectName", "")),
        calculationNumber: pick("calculationNumber", pick("reportNumber", "")),
        reportNumber: pick("reportNumber", pick("calculationNumber", "")),
        recipient: pick("recipient", ""),
        companyName: pick("companyName", ""),
        date: pick("date", ""),
        managementCode: pick("managementCode", ""),
        coverTopText: pick("coverTopText", pick("title2", "")),
        title2: pick("title2", pick("coverTopText", "")),
        coverBottomText: pick("coverBottomText", pick("title3", "")),
        title3: pick("title3", pick("coverBottomText", "")),
        brandType: pick("brandType", "ys"),
        isSavedToDb: Boolean(
          editedCover?.isSavedToDb ??
          sessionCover?.isSavedToDb ??
          reportData?.cover?.isSavedToDb,
        ),
      };
    }

    return {
      ...normalized,
      projectName: normalized.projectName || fallbackProjName,
      title1: normalized.title1 || fallbackProjName,
      calculationNumber: normalized.calculationNumber || fallbackCalcNo,
      reportNumber: normalized.reportNumber || fallbackCalcNo,
      companyName: normalized.companyName || fallbackCompany,
    };
  }, [
    isProjectTools,
    editedCover,
    sessionCover,
    serverCover,
    effectiveOfficialReport,
    reportData,
    parentRequest,
  ]);

  const condition = useMemo(() => {
    const cond = { ...(reportData?.condition || {}) };
    if (parentRequest?.designConditions?.standard) {
      const stdCode = resolveDesignStandardCode(
        parentRequest.designConditions.standard,
      );
      if (stdCode) {
        cond.designStandard = stdCode;
      }
    }
    if (taperPoleStandard?.poleType) {
      cond.standardPoleType =
        cond.standardPoleType || taperPoleStandard.poleType;
      cond.taperPoleStandard = cond.taperPoleStandard || taperPoleStandard;
    }
    return cond;
  }, [reportData, parentRequest, taperPoleStandard]);

  const poleConfig = reportData?.poleConfig || {};

  // Optional sections — only present in payload if their flag was enabled in condition
  const calculatedOp = reportData?.calculatedOp || null;
  const calculatedBaseplate = reportData?.calculatedBaseplate || null;
  const calculatedFoundation = reportData?.calculatedFoundation || null;

  // ── UI state ──
  const { isReadOnly } = useReadOnly();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDbModal, setShowDbModal] = useState(false);
  const [showSaveDraftModal, setShowSaveDraftModal] = useState(false);
  const [hasReport, setHasReport] = useState(true);
  const [toast, setToast] = useState(null);

  // ── Project Tools: Salesforce Project Submit State ──
  const [salesforceProjectInfo, setSalesforceProjectInfo] = useState(() => {
    try {
      const raw = sessionStorage.getItem(`${projectType}_salesforceProjectInfo`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isProjectSubmitted, setIsProjectSubmitted] = useState(() => {
    try {
      return (
        sessionStorage.getItem(`${projectType}_salesforceProjectSaved`) ===
        "true"
      );
    } catch {
      return false;
    }
  });
  const [isSubmittingProject, setIsSubmittingProject] = useState(false);
  const submittedCaseRef = useRef(null);
  const [showSalesforceRequiredModal, setShowSalesforceRequiredModal] =
    useState(false);
  const [showSubmitProjectModal, setShowSubmitProjectModal] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`${projectType}_salesforceProjectInfo`);
      setSalesforceProjectInfo(raw ? JSON.parse(raw) : null);
      setIsProjectSubmitted(
        sessionStorage.getItem(`${projectType}_salesforceProjectSaved`) ===
          "true",
      );
    } catch {}
  }, [projectType]);

  // ── Handlers ──

  const handleSaveCover = (updatedCover) => {
    const normalizedCover = normalizeCover(updatedCover);
    setEditedCover(normalizedCover);
    sessionStorage.setItem(
      `${projectType}_cover`,
      JSON.stringify(normalizedCover),
    );

    try {
      const snap = JSON.parse(
        sessionStorage.getItem(`${projectType}_reportSnapshot`) || "{}",
      );
      const updatedSnap = {
        ...snap,
        ...(reportData || {}),
        cover: normalizedCover,
      };
      sessionStorage.setItem(
        `${projectType}_reportSnapshot`,
        JSON.stringify(updatedSnap),
      );
    } catch (e) {
      console.error("Failed to update snapshot with cover:", e);
    }

    if (draftId) {
      saveWorkingSessionToDraft(projectType, draftId);
    }

    // Persist report header to backend API
    const foundReq = draftId ? findRequestOfCase(draftId) : null;
    const reqId =
      foundReq?.request?.id || sessionStorage.getItem("active_request_id");
    if (reqId || draftId) {
      try {
        const payload = buildReportHeaderPayload(normalizedCover);
        saveReportHeader(reqId, draftId, payload).catch((err) => {
          console.debug(
            "[ReportView] saveReportHeader background error:",
            err?.message,
          );
        });
      } catch (err) {
        console.debug("[ReportView] saveReportHeader error:", err);
      }
    }

    setShowEditCoverModal(false);
  };

  const handleSaveSingleCoverField = (field, rawVal) => {
    const val = typeof rawVal === "string" ? rawVal.trim() : (rawVal ?? "");
    const nextCover = { ...cover };

    if (field === "calculationNumber") {
      const cleanNo = val.replace(/^no\.?\s*/i, "");
      nextCover.calculationNumber = cleanNo;
      nextCover.reportNumber = cleanNo;
    } else if (field === "title1") {
      nextCover.title1 = val;
      nextCover.projectName = val;
    } else if (field === "title2") {
      nextCover.title2 = val;
      nextCover.coverTopText = val;
    } else if (field === "title3") {
      nextCover.title3 = val;
      nextCover.coverBottomText = val;
    } else if (field === "date") {
      nextCover.date = val;
    }

    setEditedCover(nextCover);
    try {
      sessionStorage.setItem(`${projectType}_cover`, JSON.stringify(nextCover));
      const snap = JSON.parse(
        sessionStorage.getItem(`${projectType}_reportSnapshot`) || "{}",
      );
      const updatedSnap = {
        ...snap,
        ...(reportData || {}),
        cover: nextCover,
      };
      sessionStorage.setItem(
        `${projectType}_reportSnapshot`,
        JSON.stringify(updatedSnap),
      );
    } catch (e) {
      console.error("Failed to persist single cover field update:", e);
    }
  };

  const onBackCalculation = () => {
    if (location.pathname.startsWith("/project-tools")) {
      navigate("/project-tools/result");
      return;
    }
    if (projectType && draftId) {
      navigate(`/projects/${projectType}/${draftId}/initial`);
      return;
    }
    const backPath = activeDraftRequestPath(projectType);
    if (backPath && backPath !== "/projects") {
      navigate(backPath);
      return;
    }
    navigate("/projects");
  };

  const onBackRequest = () => {
    if (location.pathname.startsWith("/project-tools")) {
      navigate("/project-tools");
      return;
    }
    const backPath = activeDraftRequestPath(projectType);
    if (backPath && backPath !== "/projects") {
      navigate(backPath);
      return;
    }
    navigate(`/projects/${projectType}`);
  };

  // Rename PDF filename via document.title (common browser workaround)
  const handlePrint = () => {
    const oldTitle = document.title;
    document.title =
      cover?.calculationNumber || cover?.reportNumber || "Calculation Report";
    window.print();
    document.title = oldTitle;
  };

  const handleDelete = () => {
    setHasReport(false);
    setShowDeleteConfirm(false);
    clearCalculationSession(projectType);
    navigate("/projects");
  };

  const handleConfirmSaveDb = async () => {
    setShowDbModal(false);
    if (draftId) {
      saveWorkingSessionToDraft(projectType, draftId);
      await submitCaseForCheck(draftId, getUser());
    }
    setToast({
      message: "Case saved and status updated to Ready for Check!",
      type: "success",
    });
    // Redirect to My Projects list page (/projects)
    setTimeout(() => {
      clearCalculationSession(projectType);
      clearActiveDraftId(projectType);
      navigate("/projects");
    }, 1200);
  };

  // ── Project Tools: Submit to Project Handlers ──
  const salesforceProjectLabel = salesforceProjectInfo?.projectNo
    ? `${salesforceProjectInfo.projectNo}${salesforceProjectInfo.historyNo ? `-${salesforceProjectInfo.historyNo}` : ""}`
    : "";

  const handleClickSubmitProject = () => {
    if (isProjectSubmitted || isSubmittingProject) return;
    let latestInfo = salesforceProjectInfo;
    try {
      const raw = sessionStorage.getItem(`${projectType}_salesforceProjectInfo`);
      if (raw) {
        latestInfo = JSON.parse(raw);
        setSalesforceProjectInfo(latestInfo);
      }
    } catch {}

    if (!latestInfo?.requestId) {
      setShowSalesforceRequiredModal(true);
      return;
    }
    setShowSubmitProjectModal(true);
  };

  const handleGoToSalesforceData = () => {
    setShowSalesforceRequiredModal(false);
    navigate("/project-tools/result", {
      state: { focusSalesforce: true },
    });
  };

  const handleConfirmSubmitProject = async () => {
    if (isProjectSubmitted || isSubmittingProject) return;
    let latestInfo = salesforceProjectInfo;
    try {
      const raw = sessionStorage.getItem(`${projectType}_salesforceProjectInfo`);
      if (raw) latestInfo = JSON.parse(raw);
    } catch {}

    if (!latestInfo?.requestId) {
      setShowSubmitProjectModal(false);
      setShowSalesforceRequiredModal(true);
      return;
    }

    const readSessionJson = (key, fallback) => {
      try {
        const raw = sessionStorage.getItem(`${projectType}_${key}`);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    };

    setIsSubmittingProject(true);
    try {
      const rawCondition = readSessionJson("condition", condition);
      const rawPoleConfig = readSessionJson("poleConfig", livePoleConfig);
      const rawPoles = readSessionJson("poles", livePoles);
      const rawDirectObjects = readSessionJson(
        "directObjects",
        liveDirectObjects,
      );
      const rawOverheadWires = readSessionJson(
        "overheadWires",
        liveOverheadWires,
      );
      const rawArms = readSessionJson("arms", liveArms);
      const rawTaperPoleStandard = readSessionJson(
        "taperPoleStandard",
        taperPoleStandard,
      );
      const rawStraightPoleStandard = readSessionJson(
        "straightPoleStandard",
        reportData?.straightPoleStandard || null,
      );

      // Endpoint 1: Simpan kalkulasi & buat case (skip jika retry dan caseId sudah tersimpan)
      let savedCaseId =
        submittedCaseRef.current?.requestId === latestInfo.requestId
          ? submittedCaseRef.current?.caseId
          : "";

      if (!savedCaseId) {
        const saveRes = await saveProjectCalculationToDb({
          projectInfo: latestInfo,
          condition: rawCondition,
          poleConfig: rawPoleConfig,
          poles: rawPoles,
          directObjects: rawDirectObjects,
          overheadWires: rawOverheadWires,
          arms: rawArms,
          taperPoleStandard: rawTaperPoleStandard,
          straightPoleStandard: rawStraightPoleStandard,
        });
        savedCaseId = saveRes?.caseId || "";
        if (savedCaseId) {
          submittedCaseRef.current = {
            requestId: latestInfo.requestId,
            caseId: savedCaseId,
          };
        }
      }

      // Endpoint 2: Simpan Cover / Report Header untuk case yang baru dibuat
      await saveProjectReportHeader({
        requestId: latestInfo.requestId,
        caseId: savedCaseId,
        projectInfo: latestInfo,
        cover,
      });

      submittedCaseRef.current = null;
      setIsProjectSubmitted(true);
      setShowSubmitProjectModal(false);

      // Bersihkan seluruh sesi Project Tools agar kembali fresh/blank seperti dari awal
      const prefixes = Array.from(new Set([projectType, "lighting-project"]));
      const extraKeys = [
        "projectToolsSelection",
        "taperPoleStandard",
        "straightPoleStandard",
        "poleTypeStandard",
        "standardPreset",
        "condition",
        "poleConfig",
        "poles",
        "directObjects",
        "overheadWires",
        "arms",
        "results",
        "displayResult",
        "resultsDo",
        "resultsArm",
        "resultsOhw",
        "showResults",
        "calculatedInputsFingerprint",
        "calc_snapshot",
        "reportSnapshot",
        "report",
        "hasReport",
        "cover",
        "coverInput",
        "schematic_data",
        "salesforceProjectInfo",
        "salesforceProjectSaved",
        "latest_run_id",
        "foundation_step_choice",
        "isCalculatedPole",
        "isCalculatedOp",
        "isCalculatedBp",
        "isCalculatedFd",
      ];
      try {
        prefixes.forEach((prefix) => {
          clearCalculationSession(prefix);
          extraKeys.forEach((key) =>
            sessionStorage.removeItem(`${prefix}_${key}`),
          );
        });
        forgetProjectToolsPath();
      } catch {}

      const label = `${latestInfo.projectNo}${latestInfo.historyNo ? `-${latestInfo.historyNo}` : ""}`;
      navigate("/project-tools", {
        replace: true,
        state: {
          submittedToast: {
            message: `Calculation has been submitted to project ${label}.`,
            type: "success",
          },
        },
      });
    } catch (err) {
      setShowSubmitProjectModal(false);
      const respData = err?.response?.data;
      const detail = respData?.detail;
      const errMsg =
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail
                .map(
                  (d) =>
                    `${d?.loc ? d.loc.filter((p) => p !== "body").join(".") : "Field"}: ${d?.msg || "invalid"}`,
                )
                .join("\n")
            : detail && typeof detail === "object"
              ? detail.message ||
                detail.reason ||
                detail.error ||
                JSON.stringify(detail)
              : respData?.message ||
                respData?.error ||
                err?.message ||
                "Failed to submit project calculation.";
      setToast({
        message: errMsg,
        type: "error",
      });
    } finally {
      setIsSubmittingProject(false);
    }
  };

  const poleTypeStandard = useMemo(() => {
    if (reportData?.poleTypeStandard) return reportData.poleTypeStandard;
    try {
      return (
        JSON.parse(
          sessionStorage.getItem(`${projectType}_poleTypeStandard`) || "null",
        ) || {}
      );
    } catch {
      return {};
    }
  }, [reportData, projectType]);

  const livePoles = useMemo(() => {
    if (isProjectTools) {
      try {
        const saved = sessionStorage.getItem(`${projectType}_poles`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    if (
      Array.isArray(reportData?.calculatedPoles?.poles) &&
      reportData.calculatedPoles.poles.length > 0
    ) {
      return reportData.calculatedPoles.poles;
    }
    if (Array.isArray(reportData?.poles) && reportData.poles.length > 0) {
      return reportData.poles;
    }
    try {
      const saved = sessionStorage.getItem(`${projectType}_poles`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }, [isProjectTools, reportData, projectType]);

  const liveArms = useMemo(() => {
    if (isProjectTools) {
      try {
        const saved = sessionStorage.getItem(`${projectType}_arms`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    if (
      Array.isArray(reportData?.calculatedPoles?.arms) &&
      reportData.calculatedPoles.arms.length > 0
    ) {
      return reportData.calculatedPoles.arms;
    }
    if (Array.isArray(reportData?.arms) && reportData.arms.length > 0) {
      return reportData.arms;
    }
    try {
      const saved = sessionStorage.getItem(`${projectType}_arms`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }, [isProjectTools, reportData, projectType]);

  const liveDirectObjects = useMemo(() => {
    if (isProjectTools) {
      try {
        const saved = sessionStorage.getItem(`${projectType}_directObjects`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    if (
      Array.isArray(reportData?.calculatedPoles?.directObjects) &&
      reportData.calculatedPoles.directObjects.length > 0
    ) {
      return reportData.calculatedPoles.directObjects;
    }
    if (
      Array.isArray(reportData?.directObjects) &&
      reportData.directObjects.length > 0
    ) {
      return reportData.directObjects;
    }
    try {
      const saved = sessionStorage.getItem(`${projectType}_directObjects`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }, [isProjectTools, reportData, projectType]);

  const liveOverheadWires = useMemo(() => {
    if (isProjectTools) {
      try {
        const saved = sessionStorage.getItem(`${projectType}_overheadWires`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    if (
      Array.isArray(reportData?.calculatedPoles?.overheadWires) &&
      reportData.calculatedPoles.overheadWires.length > 0
    ) {
      return reportData.calculatedPoles.overheadWires;
    }
    if (
      Array.isArray(reportData?.overheadWires) &&
      reportData.overheadWires.length > 0
    ) {
      return reportData.overheadWires;
    }
    try {
      const saved = sessionStorage.getItem(`${projectType}_overheadWires`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }, [isProjectTools, reportData, projectType]);

  const livePoleConfig = useMemo(() => {
    if (isProjectTools) {
      try {
        const saved = sessionStorage.getItem(`${projectType}_poleConfig`);
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    if (reportData?.poleConfig) return reportData.poleConfig;
    try {
      const saved = sessionStorage.getItem(`${projectType}_poleConfig`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  }, [isProjectTools, reportData, projectType]);

  // Skematik murni dipetakan dari data inputan aktif pengguna (Custom & Standard)
  const schematicParams = useMemo(() => {
    const resolvedGroundPosition =
      taperPoleStandard?.installationPole === "embedment" ||
      condition?.installationPole === "embedment" ||
      condition?.groundPosition === "embedment"
        ? "embedment"
        : taperPoleStandard?.groundPosition ||
          condition?.groundPosition ||
          undefined;

    return mapInputToSchematicParameters({
      poles: livePoles,
      arms: liveArms,
      directObjects: liveDirectObjects,
      overheadWires: liveOverheadWires,
      condition,
      poleConfig: livePoleConfig,
      groundPosition: resolvedGroundPosition,
      taperPoleStandard,
    });
  }, [
    livePoles,
    liveArms,
    liveDirectObjects,
    liveOverheadWires,
    condition,
    livePoleConfig,
    taperPoleStandard,
  ]);

  const iframeRef = useRef(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const {
    isReady,
    isGenerating,
    error: schematicError,
    schematicData,
    finalSvg,
    sendParameters,
    resetToDefault,
    openEditor,
  } = useSchematicBridge({
    iframeRef,
    schematicUrl: DEFAULT_SCHEMATIC_URL,
    projectType,
    onApplied: () => {
      setIsEditorOpen(false);
    },
    onCancel: () => {
      setIsEditorOpen(false);
    },
  });

  const lastRequestedStandardIdRef = useRef("");
  useEffect(() => {
    if (!schematicParams || !isReady || !schematicParams.isSupported) return;
    // Always hydrate this page's fresh iframe once per standardId so the
    // SVG-Edit modal displays the exact pole currently shown in the report
    // (instead of the iframe's default starter drawing).
    if (lastRequestedStandardIdRef.current === schematicParams.standardId)
      return;
    lastRequestedStandardIdRef.current = schematicParams.standardId;

    const isStandardChanged = Boolean(
      schematicData?.standardId &&
      schematicData.standardId !== schematicParams.standardId,
    );
    const hasMatchingCachedSvg = Boolean(
      !isStandardChanged &&
      schematicData?.standardId === schematicParams.standardId &&
      (schematicData?.editedSvg || schematicData?.generatedSvg),
    );
    const shouldPreserveManualEdit =
      !isStandardChanged && Boolean(schematicData?.editedSvg);

    sendParameters(schematicParams.payload, {
      standardId: schematicParams.standardId,
      replaceManualEdit: isStandardChanged,
      preserveManualEdit: shouldPreserveManualEdit,
      // Bila SVG yang cocok sudah ada di cache (hasil dari halaman Result),
      // hydrate iframe editor secara diam-diam di background tanpa memunculkan overlay loading.
      silent: hasMatchingCachedSvg,
    });
  }, [isReady, schematicParams, schematicData, sendParameters]);

  const handleEditSchematic = useCallback(() => {
    if (
      schematicParams?.isSupported &&
      isReady &&
      lastRequestedStandardIdRef.current !== schematicParams.standardId
    ) {
      lastRequestedStandardIdRef.current = schematicParams.standardId;
      sendParameters(schematicParams.payload, {
        standardId: schematicParams.standardId,
        replaceManualEdit: false,
        preserveManualEdit: Boolean(schematicData?.editedSvg),
      });
      setIsEditorOpen(true);
      setTimeout(() => openEditor(), 250);
      return;
    }
    setIsEditorOpen(true);
    openEditor();
  }, [
    isReady,
    openEditor,
    schematicData?.editedSvg,
    schematicParams,
    sendParameters,
  ]);

  const handleRegenerateSchematic = useCallback(() => {
    if (schematicParams) {
      resetToDefault(schematicParams.payload, {
        standardId: schematicParams.standardId,
      });
    }
  }, [resetToDefault, schematicParams]);

  const isMatchingSchematic = Boolean(
    schematicData?.standardId &&
    schematicParams?.standardId &&
    schematicData.standardId === schematicParams.standardId,
  );

  // Bila parameter input berubah (mis. tambah OHW / ubah pole / arm) sehingga standardId belum cocok
  // dengan SVG cache sebelumnya, langsung tandai loading sejak frame pertama (termasuk saat iframe masih boot)
  const isSchematicStale = Boolean(
    schematicParams?.isSupported &&
    schematicParams?.standardId &&
    !isMatchingSchematic,
  );

  // Skematik murni diambil dari sistem Pak Amir (tanpa fallback grafis lokal)
  const reportSchematicSvg =
    (isMatchingSchematic ? finalSvg : null) ||
    finalSvg ||
    reportData?.schematicSvg ||
    null;

  // Tampilkan loading hanya saat benar-benar sedang generate (non-silent) atau belum ada SVG sama sekali
  // dan belum terjadi error/timeout.
  const isReportSchematicLoading = Boolean(
    schematicParams?.isSupported &&
      !schematicError &&
      (isGenerating || (isSchematicStale && !reportSchematicSvg)),
  );

  // ── Render report by project type ──
  // Each template receives only the props it needs.
  // Optional sections (calculatedOp, etc.) are passed through — templates
  // check condition flags internally to decide whether to render those sections.
  const renderReport = () => {
    const commonProps = {
      cover,
      condition: {
        ...condition,
        designWindSpeed:
          effectiveOfficialReport?.designWindSpeedMS ??
          condition?.designWindSpeed ??
          condition?.windSpeed ??
          60,
        designAirDensity:
          effectiveOfficialReport?.airDensity ??
          condition?.designAirDensity ??
          condition?.airDensity ??
          1.23,
        windPressureNM2:
          effectiveOfficialReport?.windPressureNM2 ??
          condition?.windPressureNM2 ??
          Math.round(
            0.5 *
              Number(
                condition?.designAirDensity || condition?.airDensity || 1.23,
              ) *
              Math.pow(
                Number(
                  condition?.designWindSpeed || condition?.windSpeed || 60,
                ),
                2,
              ) *
              10,
          ) / 10,
        allowableStressNMm2:
          effectiveOfficialReport?.allowableStressNMm2 ??
          condition?.allowableStressNMm2 ??
          235,
      },
      poleConfig,
      results,
      resultsDo,
      resultsOhw,
      overheadWires: liveOverheadWires,
      resultsArm,
      officialReport: effectiveOfficialReport,
      schematicSvg: reportSchematicSvg,
      isSchematicEdited: Boolean(schematicData?.editedSvg),
      isSchematicGenerating: isReportSchematicLoading,
      isSchematicSupported: schematicParams?.isSupported ?? true,
      schematicUnsupportedReason: schematicParams?.unsupportedReason ?? null,
      onEditSchematic: handleEditSchematic,
      onRegenerateSchematic: handleRegenerateSchematic,
      onEditCoverField:
        !isReadOnly && !(isProjectTools && isProjectSubmitted)
          ? (field) => setEditingCoverField(field)
          : null,
    };

    return (
      <div id="report-a4">
        <LightingPoleReport
          {...commonProps}
          calculatedOp={calculatedOp}
          calculatedBaseplate={calculatedBaseplate}
          calculatedFoundation={calculatedFoundation}
        />
      </div>
    );
  };

  // ── Empty state ──
  if (!hasReport || results.length === 0 || !projectType || !reportData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-250">
        <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl w-full text-center">
            {/* Icon */}
            <div className="flex justify-center mb-8">
              <EmptyReport width={160} height={120} />
            </div>

            {/* Title */}
            <h1 className="text-2xl font-semibold text-slate-700 mb-3">
              No report generated yet
            </h1>

            {/* Description */}
            <p className="text-sm text-slate-400 mb-8 leading-relaxed">
              Complete a calculation and fill in the cover details
              <br />
              to generate your first report.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
              <button
                onClick={onBackCalculation}
                className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-[#0d3b66] to-[#3399cc] text-white rounded-lg shadow-sm hover:brightness-110 transition-all duration-200 font-medium text-base focus:outline-none focus:ring-2 focus:ring-[#3399cc]/50"
              >
                <Calculator className="w-5 h-5" />
                Go to Calculation
              </button>
            </div>
          </div>
        </div>

        {/* ── Report Auto-fetch Loading & Error Modals ── */}
        <ReportLoadingModal open={isLoadingReport} />
        <ReportErrorModal
          open={Boolean(reportError)}
          onClose={() => setReportError(null)}
          title={reportError?.title}
          message={reportError?.message}
          details={reportError?.details}
          status={reportError?.status}
          onRetry={handleRetryFetch}
          onBackToCalculation={onBackCalculation}
        />
      </div>
    );
  }

  // ── Report view ──
  return (
    <div className="w-full max-w-[1440px] mx-auto min-h-screen bg-gray-50">
      {/* Navigation bar — hidden on print */}
      <div className="print:hidden border-b border-[#0d3b66]">
        <div className="mx-auto px-4 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto scrollbar-none">
            {/* Back Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {isProjectTools ? (
                <button
                  onClick={onBackCalculation}
                  className="h-10 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded shadow-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                  title="Back to Result"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Back to Result</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={onBackRequest}
                    className="h-9 px-3 sm:px-4 rounded font-medium bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] text-xs sm:text-sm ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    title="Back to Project Detail"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span className="hidden xl:inline">
                      Back to Project Detail
                    </span>
                    <span className="hidden sm:inline xl:hidden">
                      Project Detail
                    </span>
                    <span className="sm:hidden">Back</span>
                  </button>

                  {draftId && (
                    <button
                      onClick={onBackCalculation}
                      className="h-9 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded shadow-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                      title="Back to Calculation Form"
                    >
                      <Calculator className="w-4 h-4 shrink-0" />
                      <span className="hidden md:inline">Calculation</span>
                      <span className="md:hidden">Calc</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {isProjectTools ? (
                <>
                  <button
                    onClick={handlePrint}
                    title="Export PDF"
                    className="h-10 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">Export to PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </button>

                  {!isProjectSubmitted && (
                    <button
                      type="button"
                      onClick={handleClickSubmitProject}
                      disabled={isSubmittingProject}
                      title={
                        salesforceProjectInfo?.requestId
                          ? `Submit calculation to project ${salesforceProjectLabel}`
                          : "Link Salesforce data first before submitting to project"
                      }
                      className="h-10 px-3.5 sm:px-4 text-xs sm:text-sm bg-[#0d3b66] hover:bg-[#0a2e50] text-white rounded transition-all shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isSubmittingProject ? (
                        <>
                          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <SendHorizontal className="w-4 h-4 shrink-0" />
                          <span className="hidden sm:inline">
                            Submit to Project
                          </span>
                          <span className="sm:hidden">Submit</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              ) : (
                <>
                  {!isReadOnly && (
                    <button
                      onClick={() => setShowEditCoverModal(true)}
                      title="Edit Report Cover Information"
                      className="h-9 px-3 sm:px-4 text-xs sm:text-sm bg-white text-[#0d3b66] border border-[#0d3b66] rounded hover:bg-blue-50 transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                    >
                      <FileEdit className="w-4 h-4 text-[#0d3b66] shrink-0" />
                      <span className="hidden xl:inline">
                        Edit Cover Information
                      </span>
                      <span className="hidden md:inline xl:hidden">
                        Edit Cover
                      </span>
                      <span className="md:hidden">Cover</span>
                    </button>
                  )}

                  <button
                    onClick={handlePrint}
                    title="Export PDF"
                    className="h-9 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">Export PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </button>

                  {!isReadOnly && draftId && (
                    <button
                      onClick={() => setShowDbModal(true)}
                      title="Save calculations and submit case as Ready for Check"
                      className="h-9 px-3.5 sm:px-5 text-xs sm:text-sm bg-gradient-to-r from-[#0d3b66] to-[#1a5a92] text-white rounded hover:brightness-110 transition-all shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer font-medium"
                    >
                      <SendHorizontal className="w-4 h-4 shrink-0" />
                      <span className="hidden xl:inline">Ready for Check</span>
                      <span className="hidden md:inline xl:hidden">
                        Ready for Check
                      </span>
                      <span className="md:hidden">Ready</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
          <div className="w-full max-w-xs bg-white border border-gray-200 rounded-xl shadow-xl p-4 sm:max-w-md sm:p-8 sm:rounded-2xl">
            <div className="mx-auto mb-3 flex items-center justify-center w-10 h-10 sm:w-16 sm:h-16 bg-red-100 rounded-full">
              <AlertCircle className="w-5 h-5 sm:w-8 sm:h-8 text-red-500" />
            </div>

            <h2 className="text-center font-bold text-sm sm:text-base text-gray-900 mb-1 sm:mb-2">
              Delete Report?
            </h2>
            <p className="text-center text-gray-600 text-xs sm:text-sm mb-4 sm:mb-6 leading-relaxed">
              This will delete all inputs and results. This action cannot be
              undone. Continue?
            </p>

            <div className="flex gap-2 sm:gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2 sm:py-3 font-bold text-xs sm:text-sm bg-slate-100 text-slate-600 rounded-md sm:rounded-lg hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 py-2 sm:py-3 font-bold text-xs sm:text-sm bg-red-500 text-white rounded-md sm:rounded-lg hover:bg-red-600 transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report content */}
      <div className="max-w-7xl mx-auto px-6 py-8 hp:mx-0 hp:px-0 hp:flex hp:justify-center hp:max-w-[100vh] hp:overflow-hidden">
        {renderReport()}
      </div>

      <ConfirmSaveDatabaseModal
        open={showDbModal}
        onClose={() => setShowDbModal(false)}
        onConfirm={handleConfirmSaveDb}
      />

      {/* Schematic SVG-Edit Modal (Iframe always mounted & ready) */}
      <SchematicEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        iframeRef={iframeRef}
        schematicUrl={DEFAULT_SCHEMATIC_URL}
        onOpenEditor={openEditor}
        onReset={handleRegenerateSchematic}
        isEdited={Boolean(schematicData?.editedSvg)}
      />

      {/* Single-Field Quick Edit Modal for Cover Page pencil triggers */}
      <CoverFieldEditModal
        field={editingCoverField}
        initialValue={
          editingCoverField === "calculationNumber"
            ? cover?.calculationNumber || cover?.reportNumber || ""
            : editingCoverField === "title1"
              ? cover?.title1 || cover?.projectName || ""
              : editingCoverField === "title2"
                ? cover?.title2 || cover?.coverTopText || ""
                : editingCoverField === "title3"
                  ? cover?.title3 || cover?.coverBottomText || ""
                  : editingCoverField === "date"
                    ? cover?.date || ""
                    : ""
        }
        onClose={() => setEditingCoverField(null)}
        onSave={handleSaveSingleCoverField}
      />

      {/* Cover Form Modal for editing report cover information */}
      <CoverFormModal
        open={showEditCoverModal}
        onClose={() => setShowEditCoverModal(false)}
        projectType={projectType}
        draftId={draftId}
        onConfirm={handleSaveCover}
        isEditMode={true}
      />

      <SaveDraftProjectModal
        open={showSaveDraftModal}
        onClose={() => setShowSaveDraftModal(false)}
        onNext={({ mode, projectNo }) => {
          if (draftId) {
            try {
              saveWorkingSessionToDraft(projectType, draftId);
            } catch (e) {
              console.warn("Save draft error:", e);
            }
          }
          setToast({
            message: `Draft successfully saved! (${mode === "existing" ? `Project ${projectNo}` : "New Project"})`,
            type: "success",
          });
        }}
      />

      <ToastModal toast={toast} onClose={() => setToast(null)} />

      {/* ── Salesforce Data Required Modal (when clicking Submit to Project without Salesforce data) ── */}
      {createPortal(
        <AnimatePresence>
          {showSalesforceRequiredModal && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4 print:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setShowSalesforceRequiredModal(false)}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="salesforce-required-modal-title"
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full max-w-[440px] bg-white rounded-md border border-slate-200/80 shadow-[0_24px_50px_-12px_rgba(15,23,42,0.18)] p-6 sm:p-7"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 mb-4 rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center">
                    <Database className="w-7 h-7 text-amber-500" />
                  </div>
                  <h3
                    id="salesforce-required-modal-title"
                    className="text-base sm:text-lg font-semibold text-slate-900 mb-2"
                  >
                    Salesforce Data Required
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6">
                    This calculation cannot be submitted yet because no
                    Salesforce project is linked. Please go to the{" "}
                    <span className="font-medium text-slate-800">Result</span>{" "}
                    page, enter your Project No. and History No., and click{" "}
                    <span className="font-medium text-slate-800">
                      Get Salesforce Data
                    </span>{" "}
                    first.
                  </p>
                  <div className="flex items-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => setShowSalesforceRequiredModal(false)}
                      className="flex-1 px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    >
                      OK
                    </button>
                    <button
                      type="button"
                      onClick={handleGoToSalesforceData}
                      className="flex-[1.5] px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Go to Salesforce Data</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* ── Confirm Submit to Project Modal ── */}
      {createPortal(
        <AnimatePresence>
          {showSubmitProjectModal && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4 print:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() =>
                  !isSubmittingProject && setShowSubmitProjectModal(false)
                }
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="submit-project-modal-title"
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full max-w-[440px] bg-white rounded-md border border-slate-200/80 shadow-[0_24px_50px_-12px_rgba(15,23,42,0.18)] p-6 sm:p-7"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 mb-4 rounded-full bg-blue-50 border border-blue-200/80 flex items-center justify-center">
                    <SendHorizontal className="w-6 h-6 text-[#0d3b66]" />
                  </div>
                  <h3
                    id="submit-project-modal-title"
                    className="text-base sm:text-lg font-semibold text-slate-900 mb-2"
                  >
                    Submit to Project?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6">
                    Are you sure you want to submit this calculation to project{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {salesforceProjectLabel}
                    </span>
                    ? Once submitted, the calculation will be saved to the
                    selected project and you will return to Project Tools to
                    start a new calculation.
                  </p>
                  <div className="flex items-center gap-3 w-full">
                    <button
                      type="button"
                      disabled={isSubmittingProject}
                      onClick={() => setShowSubmitProjectModal(false)}
                      className="flex-1 px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingProject}
                      onClick={handleConfirmSubmitProject}
                      className="flex-[1.3] px-4 py-2.5 rounded text-xs sm:text-sm font-medium bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {isSubmittingProject ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <SendHorizontal className="w-4 h-4 shrink-0" />
                          <span>Submit to Project</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* ── Report Loading & Error Modals ── */}
      <ReportLoadingModal open={isLoadingReport} />
      <ReportErrorModal
        open={Boolean(reportError)}
        onClose={() => setReportError(null)}
        title={reportError?.title}
        message={reportError?.message}
        details={reportError?.details}
        status={reportError?.status}
        onRetry={handleRetryFetch}
        onBackToCalculation={onBackCalculation}
      />
    </div>
  );
}
