import React from "react";

// Function to convert a "YYYY-MM-DD" date string into Japanese format "YYYY年M月D日"
export const formatDateYS = (dateString) => {
  if (!dateString) return "";

  const [y, m, d] = dateString.split("-");

  return (
    <>
      <span className="latin">{y}</span>
      <span className="jp">年</span>
      <span className="latin">{parseInt(m)}</span>
      <span className="jp">月</span>
      <span className="latin">{parseInt(d)}</span>
      <span className="jp">日</span>
    </>
  );
};

// Function to convert a "YYYY-MM-DD" date string into Japanese format "YYYY年M月D日"
export const formatDateYP = (dateString) => {
  if (!dateString) return "";

  const [y, m, d] = dateString.split("-");

  return (
    <>
      <span className="jp">平成</span>
      <span className="latin">{y}</span>
      <span className="jp">年</span>
      <span className="latin">{parseInt(m)}</span>
      <span className="jp">月</span>
      <span className="latin">{parseInt(d)}</span>
      <span className="jp">日</span>
    </>
  );
};

// Function to automatically adjust font size based on text length for report cells
export function AutoFitNameCell({ text }) {
  let fontSize = "9.5pt";

  if (text.length > 20) fontSize = "7.8pt";
  else if (text.length > 19) fontSize = "8pt";
  else if (text.length > 18) fontSize = "8.5pt";
  else if (text.length > 17) fontSize = "9pt";

  return <span style={{ fontSize, lineHeight: 1 }}>{text}</span>;
}

// Function to return the corresponding design standard text based on the given key
export const getDesignStandardText = (value) => {
  switch (value) {
    case "v60":
      return "V60";
    case "old_lighting_pole":
    case "old_lighting":
    case "lighting_pole":
    case "jil":
    case "old_jil":
      return "JIL日本照明器具工業会規格等に準拠する。";
    case "new_jil":
      return "新JIL日本照明器具工業会規格等に準拠する。";
    case "haiden":
      return "Haiden";
    default:
      return value || "";
  }
};

// Normalizes cover object so that title1/title2/title3, projectName/coverTopText/coverBottomText,
// and reportNumber/calculationNumber are consistently synchronized and populated.
export const normalizeCover = (rawCover) => {
  if (!rawCover || typeof rawCover !== "object") return {};

  let reportNumber =
    rawCover.reportNumber || rawCover.calculationNumber || "";
  let title1 = rawCover.title1 || rawCover.projectName || "";
  let title2 =
    rawCover.title2 !== undefined
      ? rawCover.title2
      : rawCover.coverTopText !== undefined
        ? rawCover.coverTopText
        : "";
  const title3 = rawCover.title3 || rawCover.coverBottomText || "";

  // Strip legacy dummy placeholders so user is required to input real project info
  if (
    reportNumber === "WS76509-001" ||
    reportNumber === "1111" ||
    reportNumber === "KB-2026-001"
  ) {
    reportNumber = "";
  }
  if (title1 === "江戸川フラワーガーデン" || title1 === "1") {
    title1 = "";
  }
  if (title2 === "強度検討" && rawCover.title1 === "江戸川フラワーガーデン") {
    title2 = "";
  }

  const mgmtParts = [
    rawCover.region,
    rawCover.author,
    rawCover.responsibleDepartment,
  ].filter(Boolean);
  const computedMgmtCode =
    rawCover.managementCode !== undefined
      ? String(rawCover.managementCode || "")
          .trim()
          .replace(/\s*[-–]\s*/g, " ― ")
      : mgmtParts.length > 0
        ? mgmtParts.join(" ― ")
        : "";

  return {
    ...rawCover,
    reportNumber,
    calculationNumber: reportNumber,
    title1,
    projectName: title1,
    title2,
    coverTopText: title2,
    title3,
    coverBottomText: title3,
    managementCode: computedMgmtCode,
    date: rawCover.date || new Date().toISOString().split("T")[0],
  };
};

// Formats calculation number as "No. {number}" (e.g. "No. 12345")
export const formatCalculationNumber = (num) => {
  if (!num) return "";
  const trimmed = String(num).trim();
  if (/^no\.?\s*/i.test(trimmed)) {
    return trimmed.replace(/^no\.?\s*/i, "No. ");
  }
  return `No. ${trimmed}`;
};

// Formats management mark: e.g. "A - V - R" -> letters in .latin, dash "―" in .jp
export const formatManagementCode = (code) => {
  if (!code) return "";
  const parts = String(code)
    .split(/\s*[―\-－–—]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return "";

  return (
    <>
      {parts.map((part, index) => (
        <React.Fragment key={index}>
          {index > 0 && <span className="jp"> ― </span>}
          <span className="latin">{part}</span>
        </React.Fragment>
      ))}
    </>
  );
};

export const getDesignStandardTextMultiple = (value) => {
  switch (value) {
    case "v60":
      return "V60";
    case "old_lighting_pole":
    case "old_lighting":
    case "lighting_pole":
    case "jil":
    case "old_jil":
      return "ＪＩＬ日本照明器具工業会規格に準拠する。";
    case "new_jil":
      return "新ＪＩＬ日本照明器具工業会規格に準拠する。";
    case "haiden":
      return "Haiden";
    default:
      return value || "";
  }
};

// Data Dummy Arm
const ARM_DATA = [
  {
    name: "歩信アーム1",
    weight: 227.1,
    quantity: 1,
    windLoadAreaFront: 796.5,
    frontArea: "",
    cf: "",
  },
  {
    name: "歩信アーム2",
    weight: 227.1,
    quantity: 1,
    windLoadAreaFront: 600.4,
    frontArea: 0.226,
    cf: 1.2,
  },
];

// Function to generate load table rows based on step height criteria
export const getRowsForStepPlusArm = (
  poleIndex,
  resultsPole,
  resultsDo,
  poleConfig,
) => {
  // Current pole step
  const currentStep = resultsPole[poleIndex];

  // Pole below current step (if any)
  const nextStep = resultsPole[poleIndex + 1];

  // Current pole step height
  const currentH = Number(currentStep.zHeight);

  // Height of the pole below (null if last step)
  const nextH = nextStep ? Number(nextStep.zHeight) : null;

  // The most basic lower limit
  const lowestPole = Number(poleConfig?.lowestHeight) || 0;

  const rows = [];

  // for direct object
  resultsDo.forEach((doItem) => {
    const doHeight = Number(doItem.zHeight) || 0;

    // appear in this step?
    const passHeight = nextStep ? doHeight > nextH : doHeight >= lowestPole;

    if (!passHeight) return;

    rows.push({
      type: "do",
      data: doItem,
    });
  });

  // for arm (loop static data)
  ARM_DATA.forEach((arm) => {
    rows.push({
      type: "arm",
      data: arm,
    });
  });

  // for pole
  resultsPole.forEach((pole) => {
    const poleH = Number(pole.zHeight) || 0;

    if (poleH >= currentH) {
      rows.push({
        type: "pole",
        data: pole,
      });
    }
  });

  return rows;
};

// Function to generate load table rows based on step height criteria
export const getRowsForStep = (
  poleIndex,
  resultsPole,
  resultsDo,
  poleConfig,
) => {
  // Current pole step
  const currentStep = resultsPole[poleIndex];

  // Pole below current step (if any)
  const nextStep = resultsPole[poleIndex + 1];

  // Current pole step height
  const currentH = Number(currentStep.zHeight);

  // Height of the pole below (null if last step)
  const nextH = nextStep ? Number(nextStep.zHeight) : null;

  // The most basic lower limit
  const lowestPole = Number(poleConfig?.lowestHeight) || 0;

  const rows = [];

  // for direct object
  resultsDo.forEach((doItem) => {
    const doHeight = Number(doItem.zHeight) || 0;

    // appear in this step?
    const passHeight = nextStep ? doHeight > nextH : doHeight >= lowestPole;

    if (!passHeight) return;

    rows.push({
      type: "do",
      data: doItem,
    });
  });

  // for pole
  resultsPole.forEach((pole) => {
    const poleH = Number(pole.zHeight) || 0;

    if (poleH >= currentH) {
      rows.push({
        type: "pole",
        data: pole,
      });
    }
  });

  return rows;
};
