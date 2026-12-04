import * as yup from "yup";

// Reusable transform: konversi string kosong → undefined, lainnya → Number
const toNumber = (_, val) =>
  val === "" || val === null ? undefined : Number(val);

export const PoleConfigSchema = (condition = {}) => {
  const isEmbedment =
    condition?.installationPole === "embedment" ||
    condition?.groundPosition === "embedment" ||
    (condition?.baseplateEnabled === false && condition?.installationPole !== "baseplate");

  const isUnderGLCondition =
    !isEmbedment &&
    (condition?.groundPosition === "under_gl" ||
      condition?.groundPosition === "underGL");

  return yup.object({
    // ===== lowestHeight: gabungan underGL & upperGL (baseplate mode) =====
    lowestHeight: yup
      .number()
      .transform(toNumber)
      .typeError("Must be a number")
      .required("Required field")
      .when([], {
        is: () => isUnderGLCondition,
        then: (schema) =>
          schema
            .min(-300, "Must be between -1 and -300 mm")
            .max(-1, "Must be between -1 and -300 mm"),
      })
      .when("groundPosition", {
        is: "underGL",
        then: (schema) =>
          !isEmbedment
            ? schema
                .required("Required field")
                .min(-300, "Must be between -1 and -300 mm")
                .max(-1, "Must be between -1 and -300 mm")
            : schema.notRequired(),
      })
      .when("groundPosition", {
        is: "upperGL",
        then: (schema) =>
          !isEmbedment
            ? schema
                .required("Required field")
                .moreThan(0, "Must be greater than 0")
            : schema.notRequired(),
      }),

    // ===== embedmentLength: embedment mode =====
    embedmentLength: yup
      .number()
      .transform(toNumber)
      .typeError("Embedment Length must be a number")
      .when([], {
        is: () => isEmbedment,
        then: (schema) =>
          schema
            .required("Embedment Length is required")
            .min(0, "Embedment Length must be positive"),
        otherwise: (schema) => schema.notRequired(),
      }),

    // ===== overdesignFactor =====
    overdesignFactor: yup
      .number()
      .transform(toNumber)
      .typeError("Must be a number")
      .required("Required field")
      .min(0.001, "Value must be greater than 0"),
  });
};
