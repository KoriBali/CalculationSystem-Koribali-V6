// =============================================================================
// FILE: src/features/calculations/services/salesforceProjectService.js
// DESKRIPSI:
//   Service adapter ("cangkang") untuk integrasi Project Information dari
//   Salesforce dan penyimpanan kombinasi Calculation Draft + Project Info ke DB.
//
// PANDUAN INTEGRASI BACKEND (NANTI SAAT ENDPOINT BE SIAP):
//   1. Ubah `USE_MOCK_SALESFORCE` menjadi `false`.
//   2. Sesuaikan URL di `SALESFORCE_ENDPOINTS` dengan endpoint resmi backend.
//   3. Sesuaikan pemetaan key pada `normalizeSalesforceProject()` bila nama
//      field dari response backend berbeda.
//   4. Hapus `MOCK_SALESFORCE_PROJECTS` jika sudah tidak diperlukan.
// =============================================================================

import api from "../../../config/api";

// Toggle mock mode — ubah ke `false` ketika endpoint BE sudah siap
export const USE_MOCK_SALESFORCE = true;

// Placeholder endpoint backend — tinggal ganti path saat BE siap
export const SALESFORCE_ENDPOINTS = {
  FETCH_PROJECT: "/api/salesforce/projects",
  SAVE_CALCULATION_PROJECT: "/api/project-tools/calculations/save",
};

// Default Management Code: Region - Author - Responsible Department (A - S - G)
export const DEFAULT_MANAGEMENT_FIELDS = {
  region: "A",
  author: "S",
  responsibleDepartment: "G",
};

// =============================================================================
// TEMPORARY MOCK DATA (Hapus / nonaktifkan saat integrasi BE selesai)
// =============================================================================
const MOCK_SALESFORCE_PROJECTS = [
  {
    project_no: "B260027",
    history_no: "001",
    request_subject: "宮下児童遊園",
    region: "A",
    author: "S",
    responsible_department: "G",
    received_date: "2026-12-01",
    person_in_charge: "花村　勇佑",
    brand_type: "ys",
  },
  {
    project_no: "B260028",
    history_no: "002",
    request_subject: "宮下児童遊園",
    region: "A",
    author: "S",
    responsible_department: "G",
    received_date: "2026-12-01",
    person_in_charge: "花村　勇佑",
    brand_type: "yp",
  },
];

// =============================================================================
// NORMALIZER & COVER MAPPER
// =============================================================================

/**
 * Normalisasi data mentah dari Salesforce / Backend API ke struktur form frontend.
 * Pastikan Region / Author / Responsible Department selalu fallback ke A - S - G.
 */
export function normalizeSalesforceProject(raw = {}) {
  const brandRaw = String(
    raw.brandType ?? raw.brand_type ?? raw.company ?? "ys",
  ).toLowerCase();

  return {
    projectNo: String(raw.projectNo ?? raw.project_no ?? "").trim(),
    historyNo: String(raw.historyNo ?? raw.history_no ?? "").trim(),
    projectName: String(
      raw.requestSubject ??
        raw.request_subject ??
        raw.projectName ??
        raw.project_name ??
        "",
    ).trim(),
    region: String(raw.region ?? "").trim() || DEFAULT_MANAGEMENT_FIELDS.region,
    author: String(raw.author ?? "").trim() || DEFAULT_MANAGEMENT_FIELDS.author,
    responsibleDepartment:
      String(
        raw.responsibleDepartment ?? raw.responsible_department ?? "",
      ).trim() || DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment,

    receivedDate: String(
      raw.receivedDate ??
        raw.received_date ??
        raw.requestDate ??
        raw.request_date ??
        "",
    ).trim(),

    personInCharge: String(
      raw.personInCharge ?? raw.person_in_charge ?? "",
    ).trim(),

    brandType: brandRaw === "yp" ? "yp" : "ys",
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
function getTodayLocalIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Bangun object Cover Report secara otomatis dari Project Information + status OK/NG.
 * - No. Report  : `${projectNo}-${historyNo}` (contoh: B260027-001)
 * - Mgmt Code   : `${region} - ${author} - ${responsibleDepartment}` (default: A - S - G)
 * - Title 1     : `projectName`
 * - Title 2     : NG -> "【強度 N.G】", OK -> "強度検討"
 * - Date        : Tanggal lokal saat report di-generate (YYYY-MM-DD)
 * - Brand Type  : "ys" (/images/ys-logo.png) | "yp" (/images/yp-logo.jpg)
 */
export function buildReportCoverFromProjectInfo(
  projectInfo,
  { isNG = false, isSavedToDb = false } = {},
) {
  if (!projectInfo) return null;

  const projectNo = String(projectInfo.projectNo || "").trim();
  const historyNo = String(projectInfo.historyNo || "").trim();
  const combinedReportNumber =
    projectNo && historyNo
      ? `${projectNo}-${historyNo}`
      : projectNo || historyNo || "";

  const region =
    String(projectInfo.region || "").trim() || DEFAULT_MANAGEMENT_FIELDS.region;
  const author =
    String(projectInfo.author || "").trim() || DEFAULT_MANAGEMENT_FIELDS.author;
  const responsibleDepartment =
    String(projectInfo.responsibleDepartment || "").trim() ||
    DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment;
  const managementCode = `${region} - ${author} - ${responsibleDepartment}`;

  const title1 = String(projectInfo.projectName || "").trim();
  const title2 = isNG ? "【強度 N.G】" : "強度検討";

  return {
    reportNumber: combinedReportNumber,
    calculationNumber: combinedReportNumber,
    region,
    author,
    responsibleDepartment,
    managementCode,
    title1,
    projectName: title1,
    title2,
    coverTopText: title2,
    title3: "",
    coverBottomText: "",
    companyName: String(projectInfo.companyName || "").trim(),
    date: getTodayLocalIsoDate(),
    brandType: projectInfo.brandType === "yp" ? "yp" : "ys",
    isSavedToDb: Boolean(isSavedToDb),
    projectInfo: { ...projectInfo },
  };
}

// =============================================================================
// API METHODS (SHELL — SIAP GANTI ENDPOINT BE)
// =============================================================================

/**
 * Tarik data Project Information dari Salesforce berdasarkan Project No & History No.
 */
export async function fetchSalesforceProject({ projectNo, historyNo }) {
  const cleanProjectNo = String(projectNo || "").trim();
  const cleanHistoryNo = String(historyNo || "").trim();

  if (!cleanProjectNo || !cleanHistoryNo) {
    return {
      found: false,
      message: "Please enter both Project No and History No.",
    };
  }

  if (USE_MOCK_SALESFORCE) {
    // Simulasi latency jaringan agar loading state bisa diuji
    await new Promise((resolve) => setTimeout(resolve, 450));

    const match = MOCK_SALESFORCE_PROJECTS.find(
      (item) =>
        item.project_no.toLowerCase() === cleanProjectNo.toLowerCase() &&
        item.history_no.toLowerCase() === cleanHistoryNo.toLowerCase(),
    );

    if (!match) {
      return {
        found: false,
        message: `Project data not found for Project No "${cleanProjectNo}" and History No "${cleanHistoryNo}".`,
      };
    }

    return {
      found: true,
      data: normalizeSalesforceProject(match),
    };
  }

  // ── REAL BACKEND CALL (Aktif otomatis saat USE_MOCK_SALESFORCE = false) ──
  try {
    const response = await api.get(SALESFORCE_ENDPOINTS.FETCH_PROJECT, {
      params: {
        project_no: cleanProjectNo,
        history_no: cleanHistoryNo,
      },
    });
    const raw = response?.data?.data ?? response?.data;
    if (!raw || (typeof raw === "object" && Object.keys(raw).length === 0)) {
      return {
        found: false,
        message: `Project data not found for Project No "${cleanProjectNo}" and History No "${cleanHistoryNo}".`,
      };
    }
    return {
      found: true,
      data: normalizeSalesforceProject(raw),
    };
  } catch (error) {
    if (error?.response?.status === 404) {
      return {
        found: false,
        message: `Project data not found for Project No "${cleanProjectNo}" and History No "${cleanHistoryNo}".`,
      };
    }
    throw error;
  }
}

/**
 * Simpan kombinasi Project Information (Salesforce) + Draft Kalkulasi ke Database.
 */
export async function saveProjectCalculationToDb({
  projectInfo,
  cover,
  calculationPayload,
}) {
  const payload = {
    project_information: {
      project_no: projectInfo.projectNo,
      history_no: projectInfo.historyNo,
      request_subject: projectInfo.projectName,
      region: projectInfo.region || DEFAULT_MANAGEMENT_FIELDS.region,
      author: projectInfo.author || DEFAULT_MANAGEMENT_FIELDS.author,
      responsible_department:
        projectInfo.responsibleDepartment ||
        DEFAULT_MANAGEMENT_FIELDS.responsibleDepartment,
      received_date: projectInfo.receivedDate,
      person_in_charge: projectInfo.personInCharge,
      company: projectInfo.brandType,
    },
    cover,
    calculation: calculationPayload,
  };

  if (USE_MOCK_SALESFORCE) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    return {
      saved: true,
      savedAt: new Date().toISOString(),
      mock: true,
      payload,
    };
  }

  // ── REAL BACKEND CALL (Aktif otomatis saat USE_MOCK_SALESFORCE = false) ──
  const response = await api.post(
    SALESFORCE_ENDPOINTS.SAVE_CALCULATION_PROJECT,
    payload,
  );
  return {
    saved: true,
    savedAt: new Date().toISOString(),
    data: response?.data,
  };
}
