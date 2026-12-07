import { validateWithYup } from "../../utils";
import { PoleConfigSchema } from "../../schemas/pole/custom/PoleConfigSchema";
import { PoleStructuralSchema } from "../../schemas/pole/custom/PoleStructuralSchema";
import { PoleFormSchema } from "../../schemas/pole/custom/PoleFormSchema";
import { DirectObjectSchema } from "../../schemas/pole/custom/DirectObjectSchema";
import { OverheadWireSchema } from "../../schemas/pole/custom/OverheadWireSchema";
import { ArmSchema } from "../../schemas/pole/custom/ArmSchema";
import { ArmObjectSchema } from "../../schemas/pole/custom/ArmObjectSchema";
import { PoleTypeSchema } from "../../schemas/pole/standard/PoleTypeSchema";
import { TaperTypeSchema } from "../../schemas/pole/standard/TaperTypeSchema";
import { StandardDirectObjectSchema } from "../../schemas/pole/standard/StandardDirectObjectSchema";

import STANDARD_POLE_DATA from "../../data/specStandardPole.json";
import { isOhwPopulated } from "../../utils/requestPayloadMapper";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const findDuplicateNameIndices = (items = []) => {
  const indicesByName = new Map();
  items.forEach((item, idx) => {
    const normalized = String(item?.name ?? "")
      .trim()
      .toLowerCase();
    if (!normalized) return;
    const list = indicesByName.get(normalized) || [];
    list.push(idx);
    indicesByName.set(normalized, list);
  });

  const duplicateIndices = new Set();
  indicesByName.forEach((indices) => {
    if (indices.length > 1) {
      indices.forEach((idx) => duplicateIndices.add(idx));
    }
  });
  return duplicateIndices;
};

const setFieldError = (errorMap, keys, field, message) => {
  keys.filter(Boolean).forEach((key) => {
    const existing = errorMap[key] || {};
    if (!existing[field]) {
      errorMap[key] = { ...existing, [field]: message };
    }
  });
};

const resolveData = ({
  condition,
  poleTypeStandard,
  taperPoleStandard,
  straightPoleStandard,
  poles,
  directObjects,
  arms,
  overheadWires,
}) => {
  const empty = { poles: [], directObjects: [], arms: [], overheadWires: [] };

  if (condition.poleType !== "standard") {
    return { poles, directObjects, arms, overheadWires };
  }

  const type = poleTypeStandard.type;

  if (type === "taper" || type === "tapered") {
    const isEmbedment =
      condition?.installationPole === "embedment" ||
      condition?.groundPosition === "embedment" ||
      taperPoleStandard?.installationPole === "embedment" ||
      taperPoleStandard?.groundPosition === "embedment";

    const isUnderGL =
      !isEmbedment &&
      (taperPoleStandard?.groundPosition === "underGL" ||
        taperPoleStandard?.groundPosition === "under_gl" ||
        condition?.groundPosition === "under_gl");

    const rawH = Number(taperPoleStandard.height);
    const mHeight = rawH > 100 ? rawH / 1000 : rawH;
    const heightKey = isUnderGL
      ? (mHeight + 0.3).toFixed(1)
      : String(Math.round(mHeight * 10) / 10);

    const dataTaper = STANDARD_POLE_DATA?.tapered || STANDARD_POLE_DATA?.taper;
    const normalizedGroundPos = isUnderGL ? "underGL" : "onGL";
    const group =
      dataTaper?.[taperPoleStandard.poleType]?.[normalizedGroundPos] || {};
    const isTypeWith100 =
      taperPoleStandard.poleType !== "IS" &&
      taperPoleStandard.poleType !== "IA";
    const nominalKey = isTypeWith100
      ? String(Math.round((Number(heightKey) - 0.1) * 10) / 10)
      : String(Math.round((Number(heightKey) + 0.1) * 10) / 10);

    const selectedPole =
      group[heightKey] ||
      group[nominalKey] ||
      group[String(rawH)] ||
      group[String(mHeight)] ||
      group[String(Math.round(mHeight))] ||
      group[(mHeight + 0.3).toFixed(1)] ||
      group[(mHeight + 0.4).toFixed(1)] ||
      Object.values(group)[0] ||
      {};

    if (!selectedPole || Object.keys(selectedPole).length === 0)
      return { error: "Standard taper pole data not found.", ...empty };

    if (isEmbedment) {
      const embLen =
        taperPoleStandard?.embedmentLength ||
        poleConfig?.embedmentLength;
      if (!embLen || isNaN(Number(embLen)) || Number(embLen) <= 0) {
        return {
          error: "Embedment Length is required.",
          poleConfigErrors: { embedmentLength: "Embedment length is required" },
          taperPoleStandardErrors: { embedmentLength: "Embedment length is required" },
          ...empty,
        };
      }
    }

    let resolvedDirectObjects = [];
    let resolvedArms = selectedPole.arms
      ? JSON.parse(JSON.stringify(selectedPole.arms))
      : [];

    // Merge user-edited arms specification when in standard mode with arms
    if (arms && arms.length > 0) {
      if (selectedPole.arms && selectedPole.arms.length > 0) {
        resolvedArms = arms.map((userArm, idx) => {
          const defArm = selectedPole.arms[idx] || selectedPole.arms[0] || {};
          const mergedArm = {
            ...defArm,
            ...userArm,
            idArm: userArm.idArm || String(idx + 1),
            name: userArm.name || defArm.name || `Arm-${idx + 1}`,
            material: userArm.material || defArm.material || "STK400",
            diameter: userArm.diameter ?? defArm.diameter ?? "60.5",
            thickness: userArm.thickness ?? defArm.thickness ?? "3.8",
            length: userArm.length ?? defArm.length ?? "180",
            expLength: userArm.expLength ?? defArm.expLength ?? userArm.length ?? "180",
            zHeight:
              userArm.installationHeightM != null && userArm.installationHeightM !== ""
                ? String(Math.round(Number(userArm.installationHeightM) * 1000))
                : (userArm.zHeight ?? userArm.height ?? defArm.zHeight ?? "4800"),
            height:
              userArm.installationHeightM != null && userArm.installationHeightM !== ""
                ? String(Math.round(Number(userArm.installationHeightM) * 1000))
                : (userArm.height ?? userArm.zHeight ?? defArm.height ?? "4800"),
            installationHeightM:
              userArm.installationHeightM != null && userArm.installationHeightM !== ""
                ? Number(userArm.installationHeightM)
                : defArm.installationHeightM != null
                  ? Number(defArm.installationHeightM)
                  : Number(userArm.zHeight ?? userArm.height ?? defArm.zHeight ?? 4800) / 1000,
            hDistance: userArm.hDistance ?? defArm.hDistance ?? "180",
            fixAngle: userArm.fixAngle ?? defArm.fixAngle ?? "0",
            nnC: userArm.nnC ?? defArm.nnC ?? "0.7",
            quantity: userArm.quantity ?? defArm.quantity ?? "1",
            armObjects:
              Array.isArray(userArm.armObjects) && userArm.armObjects.length > 0
                ? userArm.armObjects.map((userAo, aoIdx) => {
                    const armH =
                      userArm.installationHeightM != null && userArm.installationHeightM !== ""
                        ? String(Math.round(Number(userArm.installationHeightM) * 1000))
                        : (userArm.zHeight ?? userArm.height ?? defArm.zHeight ?? "4800");
                    const armInstM = Number(armH) / 1000;
                    return {
                      idAo: userAo.idAo || String(aoIdx + 1),
                      name: userAo.name || "灯具",
                      type: userAo.type || "omni",
                      frontArea: userAo.frontArea ?? "0.1",
                      sideArea: userAo.sideArea ?? "",
                      weight: userAo.weight ?? "14",
                      height: userAo.height ?? userAo.zHeight ?? armH,
                      zHeight: userAo.zHeight ?? userAo.height ?? armH,
                      installationHeightM: userAo.installationHeightM ?? armInstM,
                      hDistance: userAo.hDistance ?? "180",
                      fixAngle: userAo.fixAngle ?? "0",
                      nnC: userAo.nnC ?? "1",
                      quantity: userAo.quantity ?? "1",
                    };
                  })
                : defArm.armObjects || [],
          };
          return mergedArm;
        });
      } else {
        resolvedArms = JSON.parse(JSON.stringify(arms));
      }
    }

    if (directObjects && directObjects.length > 0) {
      directObjects.forEach((obj) => {
        if (obj.sourceType === "direct") {
          resolvedDirectObjects.push({
            ...obj,
            sideArea: obj.sideArea || obj.frontArea || "0.1",
            fixAngle: obj.fixAngle ?? "0",
          });
        } else if (obj.sourceType === "arm") {
          const armIdx = obj.armIndex ?? 0;
          const aoIdx = obj.armObjectIndex ?? 0;
          if (
            resolvedArms[armIdx] &&
            resolvedArms[armIdx].armObjects &&
            resolvedArms[armIdx].armObjects[aoIdx]
          ) {
            resolvedArms[armIdx].armObjects[aoIdx] = {
              ...resolvedArms[armIdx].armObjects[aoIdx],
              name: obj.name,
              type: obj.type,
              frontArea: obj.frontArea,
              sideArea: obj.sideArea || obj.frontArea || "0.1",
              weight: obj.weight,
              zHeight: obj.zHeight,
              nnC: obj.nnC,
              quantity: obj.quantity,
              fixAngle:
                obj.fixAngle ??
                resolvedArms[armIdx].armObjects[aoIdx].fixAngle ??
                "0",
            };
          }
        } else {
          resolvedDirectObjects.push({
            ...obj,
            sideArea: obj.sideArea || obj.frontArea || "0.1",
            fixAngle: obj.fixAngle ?? "0",
          });
        }
      });
    } else {
      resolvedDirectObjects = selectedPole.directObjects || [];
    }

    const resolvedOverheadWires = (overheadWires || []).slice(0, 4);

    return {
      poles: (poles && poles.length > 0) ? poles : (selectedPole.poles || []),
      directObjects: resolvedDirectObjects,
      arms: resolvedArms,
      overheadWires: resolvedOverheadWires,
    };
  }

  if (type === "straight") {
    const key = straightPoleStandard.combination;
    if (!key) return { error: "Please select pole combination.", ...empty };

    const selectedPole = STANDARD_POLE_DATA?.straight?.[key];
    if (!selectedPole)
      return { error: "Standard straight pole data not found.", ...empty };

    const lengths = [
      Number(straightPoleStandard.upperLength || 0),
      Number(straightPoleStandard.lowerLength || 0),
    ];

    const heights = lengths.map((_, i) =>
      lengths.slice(i).reduce((sum, val) => sum + val, 0),
    );

    const resolvedPoles = selectedPole.poles.map((sec, index) => {
      const thickness =
        index === 0
          ? straightPoleStandard.upperThickness
          : straightPoleStandard.lowerThickness;

      return {
        ...sec,
        lowerThickness: thickness,
        upperThickness: thickness,
        zHeight: heights[index],
      };
    });

    return {
      poles: resolvedPoles,
      directObjects: [],
      arms: [],
      overheadWires: [],
    };
  }

  return empty;
};

// ─── MAIN VALIDATOR ───────────────────────────────────────────────────────────
export async function validatePoleForm({
  condition,
  poleTypeStandard,
  taperPoleStandard,
  straightPoleStandard,
  poleConfig,
  poles,
  directObjects,
  overheadWires,
  arms,
}) {
  const isCustom = condition.poleType !== "standard";
  const isStandard = condition.poleType === "standard";
  const isStraight = poleTypeStandard?.type === "straight";

  // ── 1. Structural Design (all modes) ──
  const configSchema =
    typeof PoleConfigSchema === "function"
      ? PoleConfigSchema(condition)
      : PoleConfigSchema;
  const configToValidate = {
    ...poleConfig,
    overdesignFactor: poleConfig?.overdesignFactor ?? poleConfig?.overDesign,
  };
  const { isValid: isConfigValid, errors: configErrors } = await validateWithYup(
    configSchema,
    configToValidate,
  );

  if (!isConfigValid) {
    return {
      isValid: false,
      poleConfigErrors: configErrors,
      message: "Please correct the errors in Structural Design fields.",
    };
  }

  // ── 2. Pole Type Standard (standard only) ──
  if (isStandard) {
    const { isValid } = await validateWithYup(PoleTypeSchema, poleTypeStandard);
    if (!isValid) {
      return { isValid: false, message: "Please select the pole type first." };
    }
  }

  // ── 3. Taper Pole Standard (standard mode) ──
  if (isStandard) {
    const { isValid, errors } = await validateWithYup(
      TaperTypeSchema(condition),
      taperPoleStandard,
    );

    if (!isValid) {
      return {
        isValid: false,
        taperPoleStandardErrors: errors,
        message: "Please correct the errors in Taper Pole Type Specifications fields.",
      };
    }
  }

  // ── 4. Resolve data source ──
  const resolved = resolveData({
    condition,
    poleTypeStandard,
    taperPoleStandard,
    straightPoleStandard,
    poles,
    directObjects,
    arms,
    overheadWires,
  });

  if (resolved.error) {
    return { isValid: false, message: resolved.error };
  }

  if (isStandard && (!resolved.poles || resolved.poles.length === 0)) {
    return {
      isValid: false,
      message: "Please complete all required standard selections.",
    };
  }

  // ── 5. Validate poles (all modes) ──
  // ── 5a. PoleFormSchema — validasi semua poles, kumpulkan semua error ──
  const allFormErrors = {};
  let hasFormError = false;
  let hasPoleYupError = false;
  let hasPoleDupName = false;

  await Promise.all(
    (resolved.poles || []).map(async (pole, index) => {
      const poleToValidate = {
        ...pole,
        type: pole.type || pole.poleType || "Straight",
        poleType: pole.poleType || pole.type || "Straight",
      };
      const { isValid, errors } = await validateWithYup(PoleFormSchema, poleToValidate);
      if (!isValid) {
        hasFormError = true;
        hasPoleYupError = true;
        // key berdasarkan id pole dan index, value adalah errors per field
        const poleKey = pole.id || String(index + 1);
        allFormErrors[poleKey] = errors;
        if (pole.id) allFormErrors[pole.id] = errors;
        allFormErrors[String(index + 1)] = errors;
      }
    }),
  );

  // Validasi nama Pole harus unik
  const dupPoleIndices = findDuplicateNameIndices(resolved.poles || []);
  dupPoleIndices.forEach((index) => {
    hasFormError = true;
    hasPoleDupName = true;
    const pole = resolved.poles[index];
    setFieldError(
      allFormErrors,
      [pole?.id || String(index + 1), pole?.id, String(index + 1)],
      "name",
      "Pole name must be unique",
    );
  });

  if (hasFormError) {
    return {
      isValid: false,
      polesErrors: allFormErrors,
      message:
        hasPoleDupName && !hasPoleYupError
          ? "Pole names must be unique."
          : "Please correct the errors in Pole Specification fields.",
    };
  }

  // ── 5b. PoleStructuralSchema — validasi array poles sekaligus ──
  const structuralSchema = PoleStructuralSchema(poleConfig);
  const { isValid: isStructuralValid, errors: structuralErrors } =
    await validateWithYup(structuralSchema, resolved.poles);

  if (!isStructuralValid) {
    const groupedErrors = {};

    Object.entries(structuralErrors).forEach(([path, message]) => {
      const match = path.match(/^\[?(\d+)\]?\.(.+)$/);
      if (match) {
        const index = Number(match[1]);
        const field = match[2];
        const pole = resolved.poles[index];
        const poleKey = pole ? (pole.id || String(index + 1)) : String(index + 1);
        if (!groupedErrors[poleKey]) groupedErrors[poleKey] = {};
        // simpan teks error untuk ditampilkan di field & toast
        groupedErrors[poleKey][field] = message || true;
        if (pole?.id) {
          if (!groupedErrors[pole.id]) groupedErrors[pole.id] = {};
          groupedErrors[pole.id][field] = message || true;
        }
        const idxKey = String(index + 1);
        if (!groupedErrors[idxKey]) groupedErrors[idxKey] = {};
        groupedErrors[idxKey][field] = message || true;
      }
    });

    if (Object.keys(groupedErrors).length === 0) {
      const firstMessage = Object.values(structuralErrors)[0];
      return {
        isValid: false,
        polesErrors: {},
        message:
          firstMessage ||
          "Please correct the errors in Pole Specification fields.",
      };
    }

    return {
      isValid: false,
      polesErrors: groupedErrors,
      // Ambil pesan pertama dari structuralErrors untuk toast
      message: Object.values(structuralErrors)[0],
    };
  }

  // ── 6. Validate Objects (custom direct objects OR standard direct objects) ──
  const objectsToValidate =
    directObjects && directObjects.length > 0
      ? directObjects
      : resolved.directObjects || [];

  if (objectsToValidate && objectsToValidate.length > 0) {
    const allDoErrors = {};
    let hasDoError = false;
    let hasDoYupError = false;
    let hasDoDupName = false;
    const schemaToUse = isCustom
      ? DirectObjectSchema
      : StandardDirectObjectSchema;

    await Promise.all(
      objectsToValidate.map(async (directObject, index) => {
        const { isValid, errors } = await validateWithYup(
          schemaToUse,
          directObject,
        );
        if (!isValid) {
          hasDoError = true;
          hasDoYupError = true;
          const doKey = directObject.idDo || directObject.id || String(index + 1);
          allDoErrors[doKey] = errors;
          if (directObject.idDo) allDoErrors[directObject.idDo] = errors;
          allDoErrors[String(index + 1)] = errors;
        }
      }),
    );

    // Validasi nama Direct Object harus unik
    const dupDoIndices = findDuplicateNameIndices(objectsToValidate);
    dupDoIndices.forEach((index) => {
      hasDoError = true;
      hasDoDupName = true;
      const directObject = objectsToValidate[index];
      setFieldError(
        allDoErrors,
        [
          directObject?.idDo || directObject?.id || String(index + 1),
          directObject?.idDo,
          directObject?.id,
          String(index + 1),
        ],
        "name",
        "Object name must be unique",
      );
    });

    if (hasDoError) {
      return {
        isValid: false,
        doErrors: allDoErrors,
        message:
          hasDoDupName && !hasDoYupError
            ? "Direct Object names must be unique."
            : "Please correct the errors in Object fields.",
      };
    }
  }

  // ── 7. Validate Overhead Wires ──
  const wiresToValidate =
    overheadWires && overheadWires.length > 0
      ? overheadWires
      : resolved.overheadWires || [];

  if (wiresToValidate && wiresToValidate.length > 0) {
    const allOhwErrors = {};
    let hasOhwError = false;
    let hasOhwYupError = false;
    let hasOhwDupName = false;

    // Di mode Standard, semua 4 slot OHW tampil tapi bersifat optional:
    // slot yang dibiarkan kosong dilewati tanpa error; slot yang mulai diisi tetap divalidasi penuh.
    await Promise.all(
      wiresToValidate.map(async (ohw, index) => {
        if (isStandard && !isOhwPopulated(ohw)) return;
        const { isValid, errors } = await validateWithYup(
          OverheadWireSchema,
          ohw,
        );
        if (!isValid) {
          hasOhwError = true;
          hasOhwYupError = true;
          const ohwKey = ohw.idOhw || ohw.id || String(index + 1);
          allOhwErrors[ohwKey] = errors;
          if (ohw.idOhw) allOhwErrors[ohw.idOhw] = errors;
          allOhwErrors[String(index + 1)] = errors;
        }
      }),
    );

    // Validasi nama Overhead Wire harus unik (abaikan slot kosong di mode Standard)
    const dupOhwIndices = findDuplicateNameIndices(
      wiresToValidate.map((ohw) =>
        isStandard && !isOhwPopulated(ohw) ? { name: "" } : ohw,
      ),
    );
    dupOhwIndices.forEach((index) => {
      hasOhwError = true;
      hasOhwDupName = true;
      const ohw = wiresToValidate[index];
      setFieldError(
        allOhwErrors,
        [
          ohw?.idOhw || ohw?.id || String(index + 1),
          ohw?.idOhw,
          ohw?.id,
          String(index + 1),
        ],
        "name",
        "OHW name must be unique",
      );
    });

    if (hasOhwError) {
      return {
        isValid: false,
        ohwErrors: allOhwErrors,
        message:
          hasOhwDupName && !hasOhwYupError
            ? "Overhead Wire names must be unique."
            : "Please correct the errors in Overhead Wire fields.",
      };
    }
  }

  // ── 8. Validate Arms + Arm Objects (all modes with arms) ──
  const armsToValidate =
    arms && arms.length > 0 ? arms : resolved.arms || [];

  if (armsToValidate && armsToValidate.length > 0) {
    const allArmsErrors = {};
    const allAoErrors = {};
    let hasArmError = false;
    let hasArmYupError = false;
    let hasAoYupError = false;
    let hasArmDupName = false;
    let hasAoDupName = false;

    await Promise.all(
      armsToValidate.map(async (arm, armIdx) => {
        const normalizedArm = {
          ...arm,
          zHeight: arm.zHeight ?? arm.height,
          height: arm.height ?? arm.zHeight,
        };
        // Validasi arm
        const { isValid, errors } = await validateWithYup(ArmSchema, normalizedArm);
        if (!isValid) {
          hasArmError = true;
          hasArmYupError = true;
          const armKey = arm.idArm || arm.id || String(armIdx + 1);
          allArmsErrors[armKey] = errors;
          if (arm.idArm) allArmsErrors[arm.idArm] = errors;
          allArmsErrors[String(armIdx + 1)] = errors;
        }

        // Validasi semua arm objects dalam arm ini
        await Promise.all(
          (arm.armObjects || []).map(async (ao, aoIdx) => {
            const { isValid: aoValid, errors: aoErrors } =
              await validateWithYup(ArmObjectSchema, ao);
            if (!aoValid) {
              hasArmError = true;
              hasAoYupError = true;
              const aoCompoundKey = `${arm.idArm || armIdx + 1}_${ao.idAo || aoIdx + 1}`;
              allAoErrors[aoCompoundKey] = aoErrors;
              if (armsToValidate.length === 1) {
                const aoKey = ao.idAo || ao.id || String(aoIdx + 1);
                allAoErrors[aoKey] = aoErrors;
                if (ao.idAo) allAoErrors[ao.idAo] = aoErrors;
                allAoErrors[String(aoIdx + 1)] = aoErrors;
              }
            }
          }),
        );
      }),
    );

    // Validasi nama Arm harus unik
    const dupArmIndices = findDuplicateNameIndices(armsToValidate);
    dupArmIndices.forEach((armIdx) => {
      hasArmError = true;
      hasArmDupName = true;
      const arm = armsToValidate[armIdx];
      setFieldError(
        allArmsErrors,
        [
          arm?.idArm || arm?.id || String(armIdx + 1),
          arm?.idArm,
          arm?.id,
          String(armIdx + 1),
        ],
        "name",
        "Arm name must be unique",
      );
    });

    // Validasi nama Arm Object harus unik di dalam masing-masing Arm
    armsToValidate.forEach((arm, armIdx) => {
      const dupAoIndices = findDuplicateNameIndices(arm.armObjects || []);
      dupAoIndices.forEach((aoIdx) => {
        hasArmError = true;
        hasAoDupName = true;
        const ao = arm.armObjects[aoIdx];
        const aoCompoundKey = `${arm.idArm || armIdx + 1}_${ao?.idAo || aoIdx + 1}`;
        const keys =
          armsToValidate.length === 1
            ? [aoCompoundKey, ao?.idAo, ao?.id, String(aoIdx + 1)]
            : [aoCompoundKey];
        setFieldError(allAoErrors, keys, "name", "Arm object name must be unique");
      });
    });

    if (hasArmError) {
      const hasArmFieldError = Object.keys(allArmsErrors).length > 0;
      const hasAoFieldError = Object.keys(allAoErrors).length > 0;

      let message;
      if (hasArmDupName && !hasArmYupError && !hasAoFieldError) {
        message = "Arm names must be unique.";
      } else if (hasAoDupName && !hasAoYupError && !hasArmFieldError) {
        message = "Arm Object names within the same arm must be unique.";
      } else if (hasArmFieldError && hasAoFieldError) {
        message = "Please correct the errors in Arm and Arm Object fields.";
      } else if (hasArmFieldError) {
        message = "Please correct the errors in Arm Specification fields.";
      } else {
        message = "Please correct the errors in Arm Object fields.";
      }

      return {
        isValid: false,
        armsErrors: allArmsErrors,
        aoErrors: allAoErrors,
        message,
      };
    }
  }

  const sanitizedPoles = (resolved.poles || []).map((p) => {
    const isStr = (p.poleType || p.type || "Straight").toLowerCase() === "straight";
    if (isStr) {
      return {
        ...p,
        upperDiameter: p.lowerDiameter ?? p.upperDiameter,
        upperThickness: p.lowerThickness ?? p.upperThickness,
      };
    }
    return p;
  });

  return {
    isValid: true,
    resolvedPoles: sanitizedPoles,
    resolvedDirectObjects: resolved.directObjects,
    resolvedOverheadWires: (resolved.overheadWires || []).filter(isOhwPopulated),
    resolvedArms: resolved.arms,
  };
}

// ─── REPORT VALIDATOR ─────────────────────────────────────────────────────────
export async function validatePoleReport(params) {
  const { results, isCoverComplete } = params;

  if (!results || results.length === 0) {
    return {
      isValid: false,
      message: "No calculation results available. Please calculate first.",
    };
  }

  if (!isCoverComplete()) {
    return {
      isValid: false,
      message: "Please complete the Cover Information fields.",
    };
  }

  return validatePoleForm(params);
}
