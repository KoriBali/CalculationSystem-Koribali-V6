// =============================================================================
// FILE: src/features/calculations/services/salesforceProjectService.js
// DESKRIPSI:
//   Service integrasi Project Information dari API Gateway (Salesforce Requests)
//   dan penyimpanan draft kalkulasi Pole Project Tools ke project terpilih di DB.
//
// ENDPOINT RESMI BACKEND:
//   - Search Request :
//       GET /api/requests?status=internal&status=prevention_check
//           &designType=calculation&designType=drawing_calculation
//           &search=<projectNo>-<historyNo>&limit=100
//   - Save Pole Calculation :
//       POST /api/project-tools/calculation/pole/save
// =============================================================================

import api from "../../../config/api";
import {
  getMasterData,
  getMasterDesignStandards,
  getMasterMaterials,
  getMasterRegions,
} from "./masterDataService";
import { resolveStandardHeightId } from "./poleStandardService";
import {
  resolveDesignStandardId,
  mapCalculationStepPoles,
  mapCalculationDirectObjects,
  mapCalculationOverheadWires,
  mapCalculationArms,
  calculateEvaluatedPositionsM,
} from "../utils/requestPayloadMapper";

// Endpoint resmi API Gateway
export const SALESFORCE_ENDPOINTS = {
  SEARCH_REQUESTS: "/api/requests",
  SAVE_CALCULATION_PROJECT: "/api/project-tools/calculation/pole/save",
  REPORT_HEADER: (requestId, caseId) =>
    `/api/requests/${encodeURIComponent(requestId)}/calculation-cases/${encodeURIComponent(caseId)}/report-header`,
};

// Filter statis default sesuai kontrak BE untuk pencarian request Salesforce
const DEFAULT_SEARCH_STATUSES = ["internal", "prevention_check"];
const DEFAULT_SEARCH_DESIGN_TYPES = ["calculation", "drawing_calculation"];
const DEFAULT_SEARCH_LIMIT = 100;

// Default Management Code: Region - Author - Responsible Department (A - S - G)
export const DEFAULT_MANAGEMENT_FIELDS = {
  region: "A",
  author: "S",
  responsibleDepartment: "G",
};

// =============================================================================
// NORMALIZER & COVER MAPPER
// =============================================================================

/**
 * Pecah string kombinasi seperti "EPJ100001-01" menjadi { projectNo, historyNo }.
 */
function splitCombinedRequestNo(rawRequestNo = "") {
  const clean = String(rawRequestNo || "").trim();
  if (!clean) return { projectNo: "", historyNo: "" };
  const lastDash = clean.lastIndexOf("-");
  if (lastDash <= 0 || lastDash === clean.length - 1) {
    return { projectNo: clean, historyNo: "" };
  }
  return {
    projectNo: clean.slice(0, lastDash).trim(),
    historyNo: clean.slice(lastDash + 1).trim(),
  };
}

/**
 * Normalisasi tanggal (ISO datetime atau YYYY-MM-DD) menjadi format YYYY-MM-DD.
 */
function normalizeDateValue(rawDate) {
  const str = String(rawDate || "").trim();
  if (!str) return "";
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return isoMatch ? isoMatch[1] : str;
}

/**
 * Normalisasi data mentah item dari GET /api/requests (Salesforce Gateway)
 * ke struktur form frontend.
 * Menyimpan `requestId` & `requestNo` agar bisa dikirim saat POST save.
 */
export function normalizeSalesforceProject(
  raw = {},
  { fallbackProjectNo = "", fallbackHistoryNo = "" } = {},
) {
  const rawRequestNo = String(
    raw.requestNo ?? raw.request_no ?? "",
  ).trim();
  const split = splitCombinedRequestNo(rawRequestNo);

  const projectNo =
    String(
      raw.pjNo ?? raw.pj_no ?? raw.projectNo ?? raw.project_no ?? "",
    ).trim() ||
    split.projectNo ||
    String(fallbackProjectNo || "").trim();

  const historyNo =
    String(raw.historyNo ?? raw.history_no ?? "").trim() ||
    split.historyNo ||
    String(fallbackHistoryNo || "").trim();

  const brandRaw = String(
    raw.brandLine ??
      raw.brand_line ??
      raw.brandType ??
      raw.brand_type ??
      raw.company ??
      "ys",
  )
    .trim()
    .toLowerCase();

  const shared = raw.sharedDetails ?? raw.shared_details ?? {};

  return {
    requestId: String(raw.id ?? raw.requestId ?? raw.request_id ?? "").trim(),
    requestNo:
      rawRequestNo ||
      (projectNo && historyNo ? `${projectNo}-${historyNo}` : projectNo),
    projectNo,
    historyNo,
    projectName: String(
      raw.subject ??
        raw.requestSubject ??
        raw.request_subject ??
        raw.projectName ??
        raw.project_name ??
        "",
    ).trim(),
    region: String(raw.region ?? "").trim(),
    author: String(raw.author ?? "").trim(),
    responsibleDepartment: String(
      raw.responsibleDepartment ?? raw.responsible_department ?? "",
    ).trim(),
    recipient: String(
      raw.recipient ??
        raw.customerName ??
        raw.customer_name ??
        raw.companyName ??
        raw.company_name ??
        "",
    ).trim(),
    receivedDate: normalizeDateValue(
      raw.requestDate ??
        raw.request_date ??
        raw.receivedDate ??
        raw.received_date ??
        raw.createdAt ??
        raw.created_at ??
        "",
    ),
    personInCharge: String(
      raw.requesterPicName ??
        raw.requester_pic_name ??
        shared.requesterPicName ??
        shared.picName ??
        raw.picName ??
        raw.pic_name ??
        raw.personInCharge ??
        raw.person_in_charge ??
        "",
    ).trim(),
    brandType: brandRaw === "yp" ? "yp" : "ys",
    companyName: String(
      raw.companyName ?? raw.company_name ?? "",
    ).trim(),
    status: String(raw.status ?? "").trim(),
    designType: String(raw.designType ?? raw.design_type ?? "").trim(),
  };
}

/**
 * Evaluasi apakah hasil kalkulasi struktur memiliki status NG.
 * Konsisten dengan logika SummaryResultTable (numericValue >= limit => NG).
 */
export function isStructuralCalculationNG(results = [], displayResult = null) {
  const posList =
    (Array.isArray(displayResult?.checks) && displayResult.checks.length > 0
      ? displayResult.checks
      : null) ||
    (Array.isArray(displayResult?.positions) &&
    displayResult.positions.length > 0
      ? displayResult.positions
      : null) ||
    (Array.isArray(displayResult?.sections) && displayResult.sections.length > 0
      ? displayResult.sections
      : null) ||
    (displayResult?.governing ? [displayResult.governing] : null) ||
    (Array.isArray(displayResult) && displayResult.length > 0
      ? displayResult
      : null);

  if (posList && posList.length > 0) {
    return posList.some((pos, idx) => {
      if (pos?.passed === false || pos?.isNg === true) return true;
      const statusText = String(pos?.status || "").toUpperCase();
      if (statusText === "NG" || statusText === "FAIL") return true;

      const rawRatio =
        pos?.utilizationRatio ??
        pos?.utilization_ratio ??
        pos?.safetyFactor ??
        pos?.safety_factor ??
        pos?.safetyRatio ??
        pos?.stressRatio ??
        pos?.ratio ??
        pos?.value ??
        results?.[idx]?.safetyFactor;
      const limit = Number(pos?.limit ?? 1.0);
      const numericVal = Number(rawRatio);
      if (rawRatio != null && rawRatio !== "-" && !Number.isNaN(numericVal)) {
        return numericVal >= limit;
      }
      return false;
    });
  }

  if (Array.isArray(results) && results.length > 0) {
    return results.some((row) => {
      const val = Number(
        row?.safetyFactor ?? row?.utilizationRatio ?? row?.ratio,
      );
      if (!Number.isNaN(val)) {
        return val >= Number(row?.limit ?? 1.0);
      }
      return String(row?.status || "").toUpperCase() === "NG";
    });
  }

  return false;
}

/**
 * Ambil tanggal lokal hari ini dalam format YYYY-MM-DD (menghindari pergeseran UTC).
 */
export function getTodayLocalIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Bangun default Report Number dari kombinasi `projectNo-historyNo`
 * dengan mengambil 2 digit terakhir dari historyNo
 * (mis. "001" -> "01", "000" -> "00", "1" -> "01").
 */
export function buildDefaultReportNumber(projectNo, historyNo) {
  let cleanPj = String(projectNo ?? "").trim();
  let cleanHist = String(historyNo ?? "").trim();
  if (!cleanPj) return "";
  if (!cleanHist && cleanPj.includes("-")) {
    const split = splitCombinedRequestNo(cleanPj);
    if (split.projectNo && split.historyNo) {
      cleanPj = split.projectNo;
      cleanHist = split.historyNo;
    }
  }
  if (!cleanHist) return cleanPj;
  const paddedHist = /^\d+$/.test(cleanHist)
    ? cleanHist.padStart(2, "0")
    : cleanHist;
  const shortHist = paddedHist.length > 2 ? paddedHist.slice(-2) : paddedHist;
  return `${cleanPj}-${shortHist}`;
}

/**
 * Format input Management Code secara otomatis:
 * - Hanya huruf (otomatis uppercase)
 * - Maksimal 3 kombinasi huruf
 * - Otomatis dipisahkan " ― " mulai huruf kedua (mis. "as" -> "A ― S", "asg" -> "A ― S ― G")
 */
export function formatManagementCodeInput(value) {
  const letters = String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3);
  return letters.split("").join(" ― ");
}

/**
 * Bangun default Management Code dari data Salesforce (`region ― author ― responsibleDepartment`).
 * Jika tidak ada data dari Salesforce, kembalikan "" (blank -> tampil placeholder "No data").
 */
export function buildDefaultManagementCode(projectInfo = null) {
  const parts = [
    String(projectInfo?.region || "").trim(),
    String(projectInfo?.author || "").trim(),
    String(projectInfo?.responsibleDepartment || "").trim(),
  ].filter(Boolean);
  if (parts.length === 0) return "";
  return formatManagementCodeInput(parts.join(""));
}

/**
 * Bangun object Cover Report dari Project Information (Salesforce) + input Cover manual + status OK/NG.
 * - No. Report  : `${projectNo}-${last2Digits(historyNo)}` (contoh: C260217-01)
 * - Mgmt Code   : `${region} - ${author} - ${responsibleDepartment}` (saat linked Salesforce; default A - S - G)
 * - Recipient   : input "To / Recipient" untuk baris `殿` di cover
 * - Title 1     : input Line 1 (otomatis terisi Request Subject saat Get Salesforce Data)
 * - Title 2     : input Line 2 (otomatis NG -> "【強度 N.G】", OK -> "強度検討" saat Get Salesforce Data)
 * - Title 3     : input Line 3
 * - Date        : input Report Date (otomatis hari ini saat Get Salesforce Data, tetap editable)
 * - Brand Type  : "ys" (/images/ys-logo.png) | "yp" (/images/yp-logo.jpg)
 */
export function buildReportCoverFromProjectInfo(
  projectInfo,
  { isNG = false, isSavedToDb = false, coverInput = null } = {},
) {
  const hasSalesforce = Boolean(projectInfo?.requestId);
  const hasCoverInput =
    coverInput &&
    Object.values(coverInput).some((v) => String(v || "").trim() !== "");

  if (!projectInfo && !hasCoverInput) return null;

  const projectNo = String(
    projectInfo?.projectNo ?? coverInput?.projectNo ?? "",
  ).trim();
  const historyNo = String(
    projectInfo?.historyNo ?? coverInput?.historyNo ?? "",
  ).trim();
  const fallbackReportNumber =
    buildDefaultReportNumber(projectNo, historyNo) ||
    String(projectInfo?.requestNo || projectNo || historyNo || "").trim();
  const combinedReportNumber =
    coverInput?.reportNumber !== undefined
      ? String(coverInput.reportNumber).trim()
      : fallbackReportNumber;

  const hasExplicitMgmtCode = coverInput?.managementCode !== undefined;
  let region = hasSalesforce ? String(projectInfo?.region || "").trim() : "";
  let author = hasSalesforce ? String(projectInfo?.author || "").trim() : "";
  let responsibleDepartment = hasSalesforce
    ? String(projectInfo?.responsibleDepartment || "").trim()
    : "";
  let managementCode = buildDefaultManagementCode(
    hasSalesforce ? projectInfo : null,
  );

  if (hasExplicitMgmtCode) {
    managementCode = String(coverInput.managementCode).trim();
    const parts = managementCode
      .split(/\s*[-―–]\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    region = parts[0] || "";
    author = parts[1] || "";
    responsibleDepartment = parts[2] || "";
  }

  const title1 =
    coverInput?.title1 !== undefined
      ? String(coverInput.title1).trim()
      : String(projectInfo?.projectName || "").trim();

  const title2 =
    coverInput?.title2 !== undefined
      ? String(coverInput.title2).trim()
      : hasSalesforce
        ? isNG
          ? "【強度 N.G】"
          : "強度検討"
        : "";

  const title3 =
    coverInput?.title3 !== undefined ? String(coverInput.title3).trim() : "";

  const recipient =
    coverInput?.recipient !== undefined
      ? String(coverInput.recipient).trim()
      : String(projectInfo?.recipient || "").trim();

  const date =
    coverInput?.date !== undefined
      ? String(coverInput.date).trim()
      : hasSalesforce
        ? getTodayLocalIsoDate()
        : "";

  return {
    reportNumber: combinedReportNumber,
    calculationNumber: combinedReportNumber,
    region,
    author,
    responsibleDepartment,
    managementCode,
    recipient,
    title1,
    projectName: title1,
    title2,
    coverTopText: title2,
    title3,
    coverBottomText: title3,
    companyName: String(projectInfo?.companyName || "").trim(),
    date,
    brandType: projectInfo?.brandType === "yp" ? "yp" : "ys",
    isSavedToDb: Boolean(isSavedToDb),
    ...(projectInfo ? { projectInfo: { ...projectInfo } } : {}),
  };
}

// =============================================================================
// API METHODS (REAL BACKEND GATEWAY)
// =============================================================================

/**
 * Format History No. menjadi 3 digit zero-padded untuk BE
 * (mis. "0" -> "000", "1" -> "001", "12" -> "012").
 */
export function formatHistoryNoForApi(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) {
    return trimmed.padStart(3, "0");
  }
  return trimmed;
}

/**
 * Cari data Project Request dari Salesforce Gateway berdasarkan kombinasi
 * `projectNo-historyNo` (contoh: "C260217-000").
 *
 * Endpoint:
 *   GET /api/requests?status=internal&status=prevention_check
 *       &designType=calculation&designType=drawing_calculation
 *       &search=<projectNo>-<historyNo>&limit=100
 */
export async function fetchSalesforceProject({ projectNo, historyNo }) {
  const cleanProjectNo = String(projectNo || "").trim();
  const cleanHistoryNo = formatHistoryNoForApi(historyNo);

  if (!cleanProjectNo || !cleanHistoryNo) {
    return {
      found: false,
      message: "Please enter both Project No. and History No.",
    };
  }

  const searchQuery = `${cleanProjectNo}-${cleanHistoryNo}`;

  const query = new URLSearchParams();
  for (const st of DEFAULT_SEARCH_STATUSES) {
    query.append("status", st);
  }
  for (const dt of DEFAULT_SEARCH_DESIGN_TYPES) {
    query.append("designType", dt);
  }
  query.append("search", searchQuery);
  query.append("limit", String(DEFAULT_SEARCH_LIMIT));

  try {
    const response = await api.get(
      `${SALESFORCE_ENDPOINTS.SEARCH_REQUESTS}?${query.toString()}`,
    );

    const payload = response?.data?.data ?? response?.data;
    const items = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.results)
          ? payload.results
          : Array.isArray(payload?.data)
            ? payload.data
            : [];

    if (!items.length) {
      return {
        found: false,
        message: `Project request not found for "${searchQuery}".`,
      };
    }

    const lowerSearch = searchQuery.toLowerCase();
    const lowerPj = cleanProjectNo.toLowerCase();
    const lowerHist = cleanHistoryNo.toLowerCase();

    // Prioritaskan kecocokan eksak pada requestNo atau pasangan pjNo + historyNo
    const exactMatch =
      items.find((item) => {
        const reqNo = String(
          item?.requestNo ?? item?.request_no ?? "",
        )
          .trim()
          .toLowerCase();
        if (reqNo && reqNo === lowerSearch) return true;

        const pj = String(
          item?.pjNo ?? item?.pj_no ?? item?.projectNo ?? item?.project_no ?? "",
        )
          .trim()
          .toLowerCase();
        const hist = String(item?.historyNo ?? item?.history_no ?? "")
          .trim()
          .toLowerCase();
        return pj === lowerPj && hist === lowerHist;
      }) ||
      items.find((item) => {
        const reqNo = String(
          item?.requestNo ?? item?.request_no ?? "",
        )
          .trim()
          .toLowerCase();
        const pj = String(
          item?.pjNo ?? item?.pj_no ?? item?.projectNo ?? item?.project_no ?? "",
        )
          .trim()
          .toLowerCase();
        return reqNo.includes(lowerSearch) || pj === lowerPj;
      }) ||
      items[0];

    return {
      found: true,
      data: normalizeSalesforceProject(exactMatch, {
        fallbackProjectNo: cleanProjectNo,
        fallbackHistoryNo: cleanHistoryNo,
      }),
    };
  } catch (error) {
    if (error?.response?.status === 404) {
      return {
        found: false,
        message: `Project request not found for "${searchQuery}".`,
      };
    }
    throw error;
  }
}

/**
 * Bangun payload resmi `PoleToolSave` dan simpan draft kalkulasi ke project
 * terpilih melalui POST /api/project-tools/calculation/pole/save.
 */
export async function saveProjectCalculationToDb({
  projectInfo,
  condition,
  poleConfig,
  poles,
  directObjects,
  overheadWires,
  arms,
  taperPoleStandard,
  straightPoleStandard,
}) {
  const requestId = String(projectInfo?.requestId || "").trim();
  if (!requestId) {
    throw new Error(
      "Missing Request ID from Salesforce. Please reload Salesforce Data first.",
    );
  }

  if (!Array.isArray(poles) || poles.length === 0) {
    throw new Error("Pole specifications are required before saving.");
  }

  const isStandard = condition?.poleType === "standard";
  const lowestHeight =
    poleConfig?.lowestHeight !== undefined && poleConfig?.lowestHeight !== ""
      ? poleConfig.lowestHeight
      : "0";

  const isEmbedment =
    isStandard &&
    (taperPoleStandard?.groundPosition === "embedment" ||
      taperPoleStandard?.installationPole === "embedment" ||
      condition?.groundPosition === "embedment" ||
      condition?.installationPole === "embedment");

  const isUnderGL =
    isStandard &&
    !isEmbedment &&
    (taperPoleStandard?.groundPosition === "underGL" ||
      taperPoleStandard?.groundPosition === "under_gl" ||
      condition?.groundPosition === "under_gl");

  const poleStandardType = isStandard
    ? taperPoleStandard?.poleType ||
      condition?.taperPoleType ||
      straightPoleStandard?.poleType ||
      ""
    : "";

  let poleStandardHeightId = isStandard
    ? taperPoleStandard?.poleStandardHeightId ||
      straightPoleStandard?.poleStandardHeightId ||
      null
    : null;

  if (isStandard && poleStandardType) {
    const nominalH =
      taperPoleStandard?.height ||
      condition?.height ||
      (poles?.[0]?.zHeight ? Number(poles[0].zHeight) / 1000 : null);

    const dynamicallyResolvedId = await resolveStandardHeightId({
      poleType: poleStandardType,
      nominalHeight: nominalH,
      isUnderGL,
    });
    if (dynamicallyResolvedId) {
      poleStandardHeightId = dynamicallyResolvedId;
    }
  }

  const lowestHeightNum = Number(lowestHeight);
  const groundPosition = isStandard
    ? isEmbedment
      ? "embedment"
      : isUnderGL
        ? "under_gl"
        : "on_gl"
    : lowestHeightNum < 0
      ? "under_gl"
      : "on_gl";

  const evaluatedPositionsM = calculateEvaluatedPositionsM({
    isStandard,
    poleStandardType,
    poles,
    lowestHeight,
    groundPosition,
    isEmbedment,
  });

  const std = String(
    condition?.designStandard || condition?.standard || "",
  ).toLowerCase();
  const isOldJil =
    (std.includes("jil") ||
      std.includes("lighting") ||
      std === "old_lighting_pole" ||
      std === "old_jil" ||
      std === "jil") &&
    !std.includes("new");

  // Resolve designStandardId & master materials dari API
  let designStandardId = condition?.designStandardId;
  if (!designStandardId) {
    const standardsList = await getMasterDesignStandards();
    designStandardId = resolveDesignStandardId(
      condition?.designStandard || condition?.standard,
      standardsList,
    );
  }
  if (!designStandardId) {
    throw new Error(
      "Design standard could not be resolved. Please re-select the design standard.",
    );
  }

  const materialsList = await getMasterMaterials();
  const calcStepPoles = mapCalculationStepPoles(poles, materialsList);
  const calcDirectObjects = mapCalculationDirectObjects(
    directObjects || [],
    isOldJil,
  );
  const calcOverheadWires = mapCalculationOverheadWires(overheadWires || []);
  const calcArms = mapCalculationArms(arms || [], materialsList, isOldJil);

  const embedmentLengthMm =
    isEmbedment &&
    (taperPoleStandard?.embedmentLength || poleConfig?.embedmentLength)
      ? Number(
          taperPoleStandard?.embedmentLength || poleConfig?.embedmentLength,
        )
      : null;

  const caseTitle =
    String(projectInfo?.projectName || "").trim() ||
    String(projectInfo?.requestNo || "").trim() ||
    null;

  // Sesuai skema OpenAPI `PoleToolSave`
  const payload = {
    requestId,
    conditions: {
      designStandardId,
      windSpeed: Number(
        condition?.designWindSpeed ?? condition?.windSpeed ?? 60,
      ),
      airDensity: Number(
        condition?.designAirDensity ?? condition?.airDensity ?? 1.23,
      ),
      horizontalAcceleration: condition?.horizontalAcceleration
        ? Number(condition.horizontalAcceleration)
        : null,
      responseRatio: condition?.responseRatio
        ? Number(condition.responseRatio)
        : null,
    },
    input: {
      ...(isStandard && poleStandardHeightId
        ? { poleStandardHeightId }
        : {}),
      stepPoles: calcStepPoles,
      evaluatedPositionsM,
      directObjects: calcDirectObjects,
      overheadWires: calcOverheadWires,
      arms: calcArms,
      groundPosition,
      ...(isStandard && embedmentLengthMm !== null
        ? { embedmentLengthMm }
        : {}),
    },
    case: {
      title: caseTitle,
      caseLabel: null,
    },
  };

  const response = await api.post(
    SALESFORCE_ENDPOINTS.SAVE_CALCULATION_PROJECT,
    payload,
  );

  const responseData = response?.data?.data ?? response?.data ?? {};
  const caseId = extractSavedCaseId(responseData);

  return {
    saved: true,
    savedAt: new Date().toISOString(),
    requestId,
    caseId,
    data: responseData,
    payload,
  };
}

/**
 * Ekstrak `caseId` dari response POST /api/project-tools/calculation/pole/save.
 */
function extractSavedCaseId(saveData) {
  if (!saveData || typeof saveData !== "object") return "";
  const candidate =
    saveData.caseId ??
    saveData.case_id ??
    saveData.case?.id ??
    saveData.calculationCaseId ??
    saveData.calculation_case_id ??
    saveData.calculationCase?.id ??
    saveData.calculation_case?.id ??
    saveData.id ??
    "";
  return String(candidate || "").trim();
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolve UUID master code (region / author / department) dari daftar master data.
 */
function resolveMasterCodeId(
  list = [],
  targetCode = "",
  { fallbackFirstActive = false } = {},
) {
  const cleanTarget = String(targetCode || "").trim();
  if (UUID_REGEX.test(cleanTarget)) return cleanTarget;

  const items = Array.isArray(list) ? list : [];
  if (!items.length) return "";

  const lower = cleanTarget.toLowerCase();
  if (lower) {
    const matched = items.find((item) => {
      const code = String(item?.code || "").trim().toLowerCase();
      const name = String(item?.name || "").trim().toLowerCase();
      const label = String(item?.label || "").trim().toLowerCase();
      return code === lower || name === lower || label === lower;
    });
    if (matched?.id) return String(matched.id).trim();
  }

  if (fallbackFirstActive) {
    const active = items.find((item) => item?.isActive !== false && item?.id);
    if (active?.id) return String(active.id).trim();
    if (items[0]?.id) return String(items[0].id).trim();
  }

  return "";
}

/**
 * Endpoint 2: Simpan Cover / Report Header untuk case yang baru disimpan melalui
 * PUT /api/requests/{request_id}/calculation-cases/{case_id}/report-header.
 *
 * Mengikuti skema OpenAPI `ReportHeaderWrite` saat ini (sementara tanpa `recipient` & `reportDate`).
 */
export async function saveProjectReportHeader({
  requestId,
  caseId,
  projectInfo,
  cover,
}) {
  const cleanRequestId = String(requestId || projectInfo?.requestId || "").trim();
  const cleanCaseId = String(caseId || "").trim();

  if (!cleanRequestId) {
    throw new Error("Missing Request ID to save report cover header.");
  }
  if (!cleanCaseId) {
    throw new Error(
      "Calculation was saved, but server response did not return a caseId to save cover information.",
    );
  }

  // Ambil master data untuk resolve UUID regionCodeId, authorCodeId, departmentCodeId
  let masterData = null;
  try {
    masterData = await getMasterData();
  } catch (err) {
    console.warn("[saveProjectReportHeader] getMasterData failed:", err);
  }

  let regionList = masterData?.regionCodes || [];
  if (!regionList.length) {
    try {
      regionList = await getMasterRegions();
    } catch {}
  }

  const targetRegion =
    String(cover?.region || projectInfo?.region || "").trim() ||
    DEFAULT_MANAGEMENT_FIELDS.region;
  const targetAuthor =
    String(cover?.author || projectInfo?.author || "").trim() ||
    DEFAULT_MANAGEMENT_FIELDS.author;
  const targetDept =
    String(
      cover?.responsibleDepartment || projectInfo?.responsibleDepartment || "",
    ).trim() || DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment;

  const regionCodeId = resolveMasterCodeId(regionList, targetRegion, {
    fallbackFirstActive: true,
  });
  const authorCodeId =
    resolveMasterCodeId(masterData?.authorCodes || [], targetAuthor) || null;
  const departmentCodeId =
    resolveMasterCodeId(masterData?.departmentCodes || [], targetDept) || null;

  if (!regionCodeId) {
    throw new Error(
      "Could not resolve Region master code ID to save cover information.",
    );
  }

  const fallbackRequestNo =
    String(projectInfo?.requestNo || "").trim() ||
    (projectInfo?.projectNo && projectInfo?.historyNo
      ? `${projectInfo.projectNo}-${projectInfo.historyNo}`
      : String(projectInfo?.projectNo || "").trim());

  const reportNumber =
    String(cover?.reportNumber || cover?.calculationNumber || "").trim() ||
    fallbackRequestNo;

  const designRequestManagementNo = fallbackRequestNo || reportNumber;

  const reportTitle1 =
    String(cover?.title1 || cover?.projectName || "").trim() ||
    String(projectInfo?.projectName || "").trim() ||
    reportNumber;

  const reportTitle2 =
    String(cover?.title2 ?? cover?.coverTopText ?? "").trim() || null;

  const reportTitle3 =
    String(cover?.title3 ?? cover?.coverBottomText ?? "").trim() || null;

  // Sesuai skema OpenAPI `ReportHeaderWrite` (sementara tanpa `recipient` & `reportDate`)
  const payload = {
    regionCodeId,
    departmentCodeId,
    authorCodeId,
    reportNumber,
    designRequestManagementNo,
    reportTitle1,
    reportTitle2,
    reportTitle3,
  };

  const response = await api.put(
    SALESFORCE_ENDPOINTS.REPORT_HEADER(cleanRequestId, cleanCaseId),
    payload,
  );

  return {
    saved: true,
    data: response?.data?.data ?? response?.data,
    payload,
  };
}
