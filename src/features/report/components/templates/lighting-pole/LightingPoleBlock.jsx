import React from "react";
import {
  getRowsForStep,
  getDesignStandardText,
} from "../../../utils/reportFormatters";
import { SchematicReportPage } from "../../pages/SchematicReportPage";

/**
 * Terima nilai apa adanya dari backend tanpa pembulatan.
 */
const formatRawVal = (val, fallback = "") => {
  if (val === undefined || val === null || val === "") return fallback;
  return String(val);
};

/**
 * Format 1 angka di belakang desimal (misal: 1521.0, 137.3, 221.4)
 */
const toFixed1 = (val, fallback = "") => {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  return Number.isNaN(n) ? String(val) : n.toFixed(1);
};

/**
 * Format 2 angka di belakang desimal (untuk spesifikasi pendukung di Page 1)
 */
const toFixed2 = (val, fallback = "") => {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  return Number.isNaN(n) ? String(val) : n.toFixed(2);
};

/**
 * Format 3 angka di belakang desimal khusus untuk 受風面積 (misal: 1.62 -> 1.620, 0.1 -> 0.100)
 */
const toFixed3 = (val, fallback = "") => {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  return Number.isNaN(n) ? String(val) : n.toFixed(3);
};

/**
 * Format koefisien bentuk angin (C): jika integer tampil 1 desimal (1 -> "1.0"),
 * selain itu pertahankan presisi asli (0.7 -> "0.7", 1.2 -> "1.2", 0.75 -> "0.75").
 */
const formatShapeFactor = (val, fallback = "") => {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  if (Number.isNaN(n)) return String(val);
  return Number.isInteger(n) ? n.toFixed(1) : String(n);
};

/**
 * Dedicated 1-page block: ■BOX開口部断面性能の算定 (selalu 1 halaman A4 tersendiri seperti Page 2 Schematic)
 * Bila data `officialReport.opening` belum tersedia dari BE, nilai angka dibiarkan kosong dan hanya satuan yang tampil.
 */
const createOpeningBoxDedicatedBlock = (officialReport = null) => {
  const opening = officialReport?.opening ?? null;

  const pickNum = (val, formatter) =>
    val !== undefined && val !== null && val !== "" ? formatter(val) : "";

  const ixDisplay = pickNum(
    opening?.ixCm4 ?? opening?.momentOfInertiaXCm4 ?? opening?.Ix,
    toFixed2,
  );
  const iyDisplay = pickNum(
    opening?.iyCm4 ?? opening?.momentOfInertiaYCm4 ?? opening?.Iy,
    toFixed2,
  );
  const zxDisplay = pickNum(
    opening?.zxCm3 ?? opening?.sectionModulusXCm3 ?? opening?.Zx,
    toFixed2,
  );
  const zy1Display = pickNum(
    opening?.zy1Cm3 ?? opening?.sectionModulusY1Cm3 ?? opening?.Zy1,
    toFixed2,
  );
  const zy2Display = pickNum(
    opening?.zy2Cm3 ?? opening?.sectionModulusY2Cm3 ?? opening?.Zy2,
    toFixed2,
  );
  const mDisplay = pickNum(
    opening?.bendingMomentNm ?? opening?.momentNm ?? opening?.M,
    toFixed1,
  );
  const opStressDisplay = pickNum(
    opening?.calculatedStressNMm2 ?? opening?.stressNMm2,
    toFixed1,
  );
  const rawAllow = opening?.allowableStressNMm2;
  const opAllowDisplay =
    rawAllow !== undefined && rawAllow !== null && rawAllow !== ""
      ? String(Math.round(Number(rawAllow)))
      : "";
  const opStatusText =
    opening?.status != null && opening.status !== ""
      ? String(opening.status).toLowerCase() === "ok"
        ? "O.K"
        : "N.G"
      : "";

  // Nilai dimensi pada gambar opening (fallback ke dummy referensi selama BE belum kirim data opening)
  const diag = opening?.diagram ?? opening ?? {};
  const dVal = (val, dummy) =>
    val !== undefined && val !== null && val !== "" ? String(val) : dummy;

  const diagValues = {
    a: dVal(diag.a, "150"),
    b: dVal(diag.b, "130"),
    c: dVal(diag.c, "53.5"),
    d: dVal(diag.d, "40.7"),
    e: dVal(diag.e, "29.0"),
    f: dVal(diag.f, "86.7"),
    g: dVal(diag.g, "61.9"),
    h: dVal(diag.h, "26.0"),
    boxThickness: dVal(diag.boxThickness ?? diag.t, "4.5"),
    boxDepth: dVal(diag.boxDepth, "20"),
    poleDia: dVal(diag.poleDiameterMm ?? diag.diameterMm, "182"),
    poleThk: dVal(diag.poleThicknessMm ?? diag.thicknessMm, "4.5"),
    r: dVal(diag.r ?? diag.R, "91.00"),
    r0: dVal(diag.r0 ?? diag.R0, "86.50"),
    theta1: dVal(diag.theta1, "0.85"),
    theta2: dVal(diag.theta2, "0.886"),
  };

  return {
    id: "opening-box-page",
    dedicatedPage: true,
    renderPage: ({ pageNumber, cover }) => (
      <div className="page-preview">
        <div className="page-a4">
          <div className="page-header">
            No. {cover?.calculationNumber ?? ""} P-{pageNumber}
          </div>
          <div className="page1-content">
            <section className="pt-[8px]">
              <h2 className="page1-title">
                <span className="jp tracking-[0.08em]">
                  ■BOX開口部断面性能の算定
                </span>
              </h2>

              {/* 1). 仕様図 */}
              <div className="flex justify-start ml-[22px] mt-[8px]">
                <span className="page1-number">1).</span>
                <span className="page1-text tracking-[0.1em] jp">仕様図</span>
              </div>

              <div className="mt-[16px] flex justify-center">
                <svg
                  viewBox="-45 -35 1100 845"
                  className="w-[168mm] max-w-full h-auto block"
                  role="img"
                  aria-label="BOX開口部仕様図"
                >
                  <image
                    href="/images/opening-box-report.png"
                    x="0"
                    y="0"
                    width="912"
                    height="798"
                  />
                  <g
                    fill="#000"
                    fontSize="23"
                    fontFamily='"Times New Roman", "IPAex Mincho", serif'
                  >
                    {/* Dimensi atas: c, d, e */}
                    <text x="317" y="-2" textAnchor="middle">
                      c= {diagValues.c}
                    </text>
                    <text x="347" y="61" textAnchor="middle">
                      d= {diagValues.d}
                    </text>
                    <text x="464" y="125" textAnchor="middle">
                      e= {diagValues.e}
                    </text>

                    {/* Spesifikasi pipa kanan atas */}
                    <text
                      x="834"
                      y="122"
                      textAnchor="start"
                      dominantBaseline="central"
                    >
                      φ {diagValues.poleDia} × t {diagValues.poleThk}
                    </text>

                    {/* Sumbu Y (atas & bawah) */}
                    <text
                      x="582"
                      y="124"
                      textAnchor="start"
                      dominantBaseline="central"
                    >
                      Y
                    </text>
                    <text
                      x="554"
                      y="742"
                      textAnchor="end"
                      dominantBaseline="central"
                    >
                      Y
                    </text>

                    {/* Dimensi vertikal kiri: a, b */}
                    <text
                      x="-11"
                      y="414"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform="rotate(-90 -12 414)"
                    >
                      a= {diagValues.a}
                    </text>
                    <text
                      x="61"
                      y="412"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform="rotate(-90 60 412)"
                    >
                      b= {diagValues.b}
                    </text>

                    {/* Tebal pelat box */}
                    <text x="176" y="312" textAnchor="middle">
                      t {diagValues.boxThickness}
                    </text>

                    {/* Sumbu X (kiri & kanan) */}
                    <text x="180" y="406" textAnchor="middle">
                      X
                    </text>
                    <text x="886" y="406" textAnchor="middle">
                      X
                    </text>

                    {/* Sudut θ1, θ2 & nilainya */}
                    <text
                      x="404"
                      y="310"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      θ2
                    </text>
                    <text
                      x="447"
                      y="371"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      θ1
                    </text>
                    <text
                      x="466"
                      y="444"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      θ1= {diagValues.theta1}(rad)
                    </text>
                    <text
                      x="466"
                      y="476"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      θ2= {diagValues.theta2}(rad)
                    </text>

                    {/* Radius R & R0 (sejajar panah) */}
                    <text
                      x="688"
                      y="281"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform="rotate(-42 696 281)"
                    >
                      R= {diagValues.r}
                    </text>
                    <text
                      x="714"
                      y="479"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform="rotate(30 714 479)"
                    >
                      R0= {diagValues.r0}
                    </text>

                    {/* Dimensi bawah: 20, h, f, g */}
                    <text x="188" y="717" textAnchor="middle">
                      {diagValues.boxDepth}
                    </text>
                    <text x="682" y="717" textAnchor="middle">
                      h= {diagValues.h}
                    </text>
                    <text x="515" y="780" textAnchor="middle">
                      f= {diagValues.f}
                    </text>
                    <text x="730" y="780" textAnchor="middle">
                      g= {diagValues.g}
                    </text>
                  </g>
                </svg>
              </div>

              {/* 断面性能一覧 */}
              <div className="w-fit mx-auto mt-[28px] flex flex-col gap-[10px]">
                <div>
                  <div className="jp tracking-[0.08em]">
                    ・ X軸に関する断面二次モーメント
                  </div>
                  <div className="ml-[42px]">
                    Ix =
                    <span className="inline-block min-w-[52px] text-right mr-[4px]">
                      {ixDisplay}
                    </span>
                    cm<sup>4</sup>
                  </div>
                </div>

                <div>
                  <div className="jp tracking-[0.08em]">
                    ・ Y軸に関する断面二次モーメント
                  </div>
                  <div className="ml-[42px]">
                    Iy =
                    <span className="inline-block min-w-[52px] text-right mr-[4px]">
                      {iyDisplay}
                    </span>
                    cm<sup>4</sup>
                  </div>
                </div>

                <div>
                  <div className="jp tracking-[0.08em]">
                    ・ X軸に関する断面係数
                  </div>
                  <div className="ml-[42px]">
                    Zx =
                    <span className="inline-block min-w-[52px] text-right mr-[4px]">
                      {zxDisplay}
                    </span>
                    cm<sup>3</sup>
                  </div>
                </div>

                <div>
                  <div className="jp tracking-[0.08em]">
                    ・ Y軸に関する断面係数
                  </div>
                  <div className="ml-[36px]">
                    Zy1 =
                    <span className="inline-block min-w-[52px] text-right mr-[4px]">
                      {zy1Display}
                    </span>
                    cm<sup>3</sup>
                  </div>
                  <div className="ml-[36px]">
                    Zy2 =
                    <span className="inline-block min-w-[52px] text-right mr-[4px]">
                      {zy2Display}
                    </span>
                    cm<sup>3</sup>
                  </div>
                </div>
              </div>

              {/* 2). 断面算定 */}
              <div className="mt-[18px] flex flex-col">
                <div className="flex justify-start ml-[22px]">
                  <span className="page1-number">2).</span>
                  <span className="page1-text tracking-[0.1em] jp">
                    断面算定
                  </span>
                </div>

                <div className="ml-[48px] mt-[2px] jp tracking-[0.05em]">
                  安全側として、地際部の応力を採用し最弱断面方向にて検討する。(Zy1)
                </div>

                <div className="ml-[38px] mt-[12px]">
                  <span className="jp tracking-[0.08em]">・曲げモーメント</span>
                  <span className="ml-[12px]">
                    M =
                    <span className="inline-block min-w-[54px] text-right mr-[4px]">
                      {mDisplay}
                    </span>
                    N・m
                  </span>
                </div>

                <div className="ml-[38px] mt-[10px]">
                  <div className="jp tracking-[0.08em]">・強度判定</div>
                  <div className="ml-[28px] mt-[2px] inline-block border-b border-black pb-[3px] pr-[36px]">
                    <span className="tracking-[0.08em]">cσb&apos; =</span>
                    <span className="ml-[6px]">M/Zy1 =</span>
                    <span className="inline-block min-w-[48px] text-right mr-[4px]">
                      {opStressDisplay}
                    </span>
                    <span>
                      N/mm<sup>2</sup>
                    </span>
                    <span className="mx-[18px]">&lt;</span>
                    <span className="inline-block min-w-[32px] text-right mr-[4px]">
                      {opAllowDisplay}
                    </span>
                    <span>
                      N/mm<sup>2</sup>
                    </span>
                    <span>
                      {opStatusText ? `・・・${opStatusText}` : "・・・"}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    ),
  };
};

export const createBlocks = (
  results = [],
  resultsDo = [],
  poleConfig = {},
  officialReport = null,
  condition = {},
  hasSchematicPage = false,
  overheadWires = [],
) => {
  const blocks = [];
  let sectionCounter = 0;

  // Deteksi lebih awal keberadaan OHW, Direct Object, dan Arm Object untuk dipakai di Page 1 (C: 風力係数) & section selanjutnya
  const rawOhwSource =
    (Array.isArray(officialReport?.geometry?.overheadWires) &&
    officialReport.geometry.overheadWires.length > 0
      ? officialReport.geometry.overheadWires
      : null) ||
    (Array.isArray(overheadWires) && overheadWires.length > 0
      ? overheadWires
      : null) ||
    (Array.isArray(officialReport?.overheadWires) &&
    officialReport.overheadWires.length > 0
      ? officialReport.overheadWires
      : null) ||
    (Array.isArray(officialReport?.overhead_wires) &&
    officialReport.overhead_wires.length > 0
      ? officialReport.overhead_wires
      : []);

  const hasOhwFieldVal = (v) =>
    v !== undefined && v !== null && String(v).trim() !== "";

  const ohwSpecRows = rawOhwSource.filter(
    (w) =>
      w &&
      [
        w.name,
        w.wireName,
        w.wire_name,
        w.span,
        w.spanLengthM,
        w.span_length_m,
        w.diameter,
        w.diameterMm,
        w.diameter_mm,
        w.weight,
        w.massPerLengthKgM,
        w.mass_per_length_kg_m,
      ].some(hasOhwFieldVal),
  );

  const hasOverheadWires = ohwSpecRows.length > 0;

  const hasDirectObject =
    (Array.isArray(officialReport?.geometry?.directObjects) &&
      officialReport.geometry.directObjects.length > 0) ||
    (Array.isArray(officialReport?.directObjects) &&
      officialReport.directObjects.length > 0) ||
    (Array.isArray(officialReport?.sections) &&
      officialReport.sections.some((sec) =>
        (sec?.rows || []).some(
          (r) => r?.kind === "direct_object" || r?.kind === "directObject",
        ),
      )) ||
    (Array.isArray(resultsDo) && resultsDo.length > 0);

  const hasArmObject =
    (Array.isArray(officialReport?.geometry?.arms) &&
      officialReport.geometry.arms.some(
        (a) => Array.isArray(a?.objects) && a.objects.length > 0,
      )) ||
    (Array.isArray(officialReport?.arms) &&
      officialReport.arms.some(
        (a) =>
          Array.isArray(a?.loads) &&
          (a.loads.some(
            (l) =>
              l?.kind === "arm_object" ||
              l?.kind === "armObject" ||
              l?.kind === "object" ||
              l?.kind === "fixture" ||
              (l?.kind && l.kind !== "arm" && l.kind !== "arm_body"),
          ) ||
            a.loads.length > 1),
      )) ||
    (Array.isArray(officialReport?.sections) &&
      officialReport.sections.some((sec) =>
        (sec?.rows || []).some(
          (r) => r?.kind === "arm_object" || r?.kind === "armObject",
        ),
      ));

  const hasFixtureOrDirectObject = hasDirectObject || hasArmObject;

  // ── 0. PAGE 1 BLOCKS (1. 計算条件 & 1) ~ 5) 支持柱の仕様) ────────────────────

  // p1-1: 1. 計算条件 + 1). 設計基準 + 2). 設計風速
  blocks.push({
    id: "p1-1",
    node: (
      <section className="pt-[20px]">
        <h2 className="page1-title">
          <span className="page1-number">1.</span>
          <span className="page1-text tracking-[0.1em] jp">計算条件</span>
        </h2>

        {/* 1) Design standard */}
        <div className="page1-item">
          <span className="page1-number">1).</span>
          <span className="page1-text tracking-[0.1em] jp">設計基準</span>
          <span className="page1-text tracking-[0.1em] jp ml-[8px] mr-[8px]">
            :
          </span>
          <span className="page1-text tracking-[0.1em] jp">
            {getDesignStandardText(condition?.designStandard)}
          </span>
        </div>

        {/* 2) Wind speed */}
        <div className="flex justify-start ml-[22px]">
          <span className="page1-number">2).</span>
          <span className="page1-text tracking-[0.1em] jp">設計風速</span>
          <span className="page1-text tracking-[0.1em] jp ml-[8px] mr-[8px]">
            :
          </span>
          <span className="page1-text">
            V ={" "}
            {formatRawVal(
              officialReport?.designWindSpeedMS ??
                condition?.designWindSpeed ??
                condition?.windSpeed ??
                60,
            )}{" "}
            m/s
          </span>
        </div>
      </section>
    ),
  });

  // p1-2: 3). 風荷重
  blocks.push({
    id: "p1-2",
    node: (
      <section className="pt-[20px]">
        <div className="flex flex-col">
          <div className="flex justify-start ml-[22px] mb-0">
            <span className="page1-number">3).</span>
            <span className="page1-text tracking-[0.1em] jp">風荷重</span>
            <span className="page1-text tracking-[0.1em] jp ml-[22.8px] mr-[8px]">
              :
            </span>
            <span className="page1-text">P = q・C・A (N)</span>
          </div>

          <div className="flex ml-[44px] tracking-[0.1em] jp">ここで</div>

          <div className="flex ml-[68px] flex-col">
            <div className="flex justify-start">
              <span>q:</span>
              <span className="jp tracking-[0.1em] ml-[6px]">速度圧</span>
              <span className="mr-[22px]">
                (N/m<sup>2</sup>)
              </span>
              <span className="jp tracking-[0.1em] mr-[3px]">空気密度</span>
              <span>
                ρ ={" "}
                {formatRawVal(
                  condition?.designAirDensity ?? condition?.airDensity ?? 1.23,
                )}{" "}
                N・sec<sup>2</sup>/m<sup>4</sup>
              </span>
            </div>
            <div className="ml-[19px]">
              q = 1/2・ρ・V<sup>2</sup> ={" "}
              {toFixed1(
                officialReport?.windPressureNM2 ??
                  condition?.windPressureNM2 ??
                  0.5 *
                    Number(
                      condition?.designAirDensity ||
                        condition?.airDensity ||
                        1.23,
                    ) *
                    Math.pow(
                      Number(
                        condition?.designWindSpeed ||
                          condition?.windSpeed ||
                          60,
                      ),
                      2,
                    ),
              )}{" "}
              N/m<sup>2</sup>
            </div>

            <div className="flex justify-start">
              <span>C:</span>
              <span className="jp tracking-[0.1em] ml-[4px]">風力係数</span>
            </div>
            <div className="flex justify-start ml-[19px]">
              <span className="jp tracking-[0.1em] mr-[2px]">○鋼管:</span>
              <span className="mr-9">
                {formatShapeFactor(officialReport?.poleShapeFactor ?? 0.7)}
              </span>
              {hasFixtureOrDirectObject && (
                <>
                  <span className="jp tracking-[0.1em] mr-[2px]">灯具:</span>
                  <span className="mr-9">
                    {formatShapeFactor(officialReport?.armObjectShapeFactor)}
                  </span>
                </>
              )}
              {hasOverheadWires && (
                <>
                  <span className="jp tracking-[0.1em] mr-[2px]">架空線:</span>
                  <span>
                    {formatShapeFactor(officialReport?.overheadWireShapeFactor)}
                  </span>
                </>
              )}
            </div>

            <div className="flex justify-start">
              <span>A:</span>
              <span className="jp tracking-[0.1em] ml-[4px]">受風圧面積</span>
              <span>
                (m<sup>2</sup>)
              </span>
            </div>
          </div>
        </div>
      </section>
    ),
  });

  // p1-3: 4). 短期許容曲げ応力度
  blocks.push({
    id: "p1-3",
    node: (
      <section className="pt-[20px]">
        <div className="flex flex-col">
          <div className="flex justify-start ml-[22px] mb-0">
            <span className="page1-number">4).</span>
            <span className="page1-text jp tracking-[0.1em]">
              短期許容曲げ応力度
            </span>
            <span className="page1-text">(SS400, STK400, STKR400)</span>
          </div>
          <div className="flex ml-[44px]">
            <span className="mr-[4px]">sfb</span>
            <span>
              ={" "}
              {formatRawVal(
                officialReport?.allowableStressNMm2 ??
                  condition?.allowableStressNMm2 ??
                  235,
              )}{" "}
              N/mm<sup>2</sup>
            </span>
          </div>
        </div>
      </section>
    ),
  });

  // Helper render spesifikasi 1 OHW (dipakai di bagian 6). 架空線の仕様)
  const renderOhwSpecBlock = (w) => {
    const wireName = formatRawVal(w?.name ?? w?.wireName ?? w?.wire_name, "");

    const rawSpanM =
      w?.spanLengthM ?? w?.span_length_m ?? w?.spanM ?? w?.span_m;
    let spanDisplay = "";
    if (rawSpanM !== undefined && rawSpanM !== null && rawSpanM !== "") {
      spanDisplay = toFixed1(rawSpanM);
    } else if (w?.span !== undefined && w?.span !== null && w?.span !== "") {
      const n = Number(w.span);
      spanDisplay = Number.isNaN(n)
        ? String(w.span)
        : toFixed1(n > 10 ? n / 1000 : n);
    }

    const rawDia = w?.diameterMm ?? w?.diameter_mm ?? w?.diameter;
    const diaDisplay =
      rawDia !== undefined && rawDia !== null && rawDia !== ""
        ? toFixed2(rawDia)
        : "";

    const rawWeight =
      w?.massPerLengthKgM ??
      w?.mass_per_length_kg_m ??
      w?.unitWeightKgM ??
      w?.unit_weight_kg_m ??
      w?.weight;
    const weightDisplay =
      rawWeight !== undefined && rawWeight !== null && rawWeight !== ""
        ? toFixed3(rawWeight)
        : "";

    return (
      <div className="flex flex-col">
        <div className="grid grid-cols-[78px_12px_1fr] items-baseline">
          <span className="jp tracking-[0.1em]">架空線</span>
          <span className="jp">:</span>
          <span>{wireName}</span>
        </div>
        <div className="grid grid-cols-[78px_12px_1fr] items-baseline">
          <span>
            <span className="jp tracking-[0.1em]">スパン</span>S
          </span>
          <span className="jp">:</span>
          <span>{spanDisplay ? `${spanDisplay} m` : "m"}</span>
        </div>
        <div className="grid grid-cols-[78px_12px_1fr] items-baseline">
          <span>
            <span className="jp tracking-[0.1em]">計算外径</span>
            <span className="jp">φ</span>
          </span>
          <span className="jp">:</span>
          <span>{diaDisplay ? `${diaDisplay} mm` : "mm"}</span>
        </div>
        <div className="grid grid-cols-[78px_12px_1fr] items-baseline">
          <span>
            <span className="jp tracking-[0.1em]">単位重量</span>w
          </span>
          <span className="jp">:</span>
          <span>{weightDisplay ? `${weightDisplay} kg/m` : "kg/m"}</span>
        </div>
      </div>
    );
  };

  // p1-4-*: 5). 支持柱の仕様
  const poleRows = results?.filter((r) => !r?.kind || r?.kind === "pole") ?? [];
  const armRows = results?.filter((r) => r?.kind === "arm") ?? [];

  const renderSpecRow = (r, index, isArm = false) => {
    const wVal = r?.unitWeightKgM ?? r?.unitWeight ?? r?.fixLoad;
    const iVal = r?.momentOfInertiaCm4 ?? r?.momentInertia;
    const radVal = r?.radiusOfGyrationCm ?? r?.radiusGyration;
    const aVal =
      r?.crossSectionalAreaCm2 ?? r?.crossSectionArea ?? r?.sectionArea;
    const rawDia = r?.diameterMm ?? r?.lowerDiameter ?? r?.diameter;
    const rawThk = r?.thicknessMm ?? r?.lowerThickness ?? r?.thickness;
    const diaVal = Number(rawDia) || 0;
    const diaCm = diaVal > 0 ? diaVal / 10 : 0;
    const rawZ =
      r?.sectionModulusCm3 ??
      r?.sectionModulus ??
      (!isArm
        ? (officialReport?.sections?.[index]?.sectionModulusCm3 ??
          officialReport?.sections?.[index]?.sectionModulus)
        : null) ??
      null;
    const zVal =
      rawZ != null && rawZ !== ""
        ? rawZ
        : iVal && diaCm > 0
          ? (2 * Number(iVal)) / diaCm
          : null;

    const displayName =
      r?.name ||
      r?.poleName ||
      (isArm ? `アーム-${index + 1}` : `Pole-${index + 1}`);

    return (
      <div className="ml-[44px] grid grid-cols-[210px_160px] gap-x-[35px] w-fit">
        <div className="flex flex-col">
          <div className="flex whitespace-nowrap items-baseline">
            <span className="mr-1 jp tracking-[0.1em]">{displayName}:</span>
            <span className="jp">φ</span>
            <span className="tracking-[0.05em]">{formatRawVal(rawDia)}</span>
            <span className="text-[10.5pt] mx-[1.5px]">×</span>
            <span className="tracking-[0.05em]">t{formatRawVal(rawThk)}</span>
          </div>
          <div className="flex justify-start">
            <div className="flex flex-col mr-1">
              <div>w</div>
              <div>I</div>
              <div>i</div>
            </div>
            <div className="flex flex-col mr-1">
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
            </div>
            <div className="flex flex-col">
              <div className="tracking-[0.05em]">{toFixed2(wVal)} kg/m</div>
              <div className="tracking-[0.05em]">
                {toFixed2(iVal)} cm<sup>4</sup>
              </div>
              <div className="tracking-[0.05em]">{toFixed2(radVal)} cm</div>
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <div className="flex whitespace-nowrap items-baseline">
            {r?.materialName || r?.material || ""}
          </div>
          <div className="flex justify-start">
            <div className="flex flex-col mr-1">
              <div>A</div>
              <div>Z</div>
            </div>
            <div className="flex flex-col mr-1">
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
            </div>
            <div className="flex flex-col">
              <div className="tracking-[0.05em]">
                {toFixed2(aVal)} cm<sup>2</sup>
              </div>
              <div className="tracking-[0.05em]">
                {toFixed2(zVal)} cm<sup>3</sup>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (poleRows.length > 0) {
    // Gabungkan judul 5). 支持柱の仕様 + Pole pertama agar judul tidak pernah terpisah sendiri
    blocks.push({
      id: "p1-4-pole-0",
      node: (
        <section className="pt-[20px]">
          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">5).</span>
              <span className="page1-text jp tracking-[0.1em]">
                支持柱の仕様
              </span>
            </div>
            {renderSpecRow(poleRows[0], 0, false)}
          </div>
        </section>
      ),
    });

    poleRows.slice(1).forEach((r, idx) => {
      blocks.push({
        id: `p1-4-pole-${idx + 1}`,
        node: (
          <section className="pt-[18px]">
            {renderSpecRow(r, idx + 1, false)}
          </section>
        ),
      });
    });

    armRows.forEach((r, idx) => {
      blocks.push({
        id: `p1-4-arm-${idx}`,
        node: (
          <section className={idx === 0 ? "pt-[16px]" : "pt-[18px]"}>
            {renderSpecRow(r, idx, true)}
          </section>
        ),
      });
    });
  } else if (armRows.length > 0) {
    blocks.push({
      id: "p1-4-arm-0",
      node: (
        <section className="pt-[20px]">
          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">5).</span>
              <span className="page1-text jp tracking-[0.1em]">
                支持柱の仕様
              </span>
            </div>
            {renderSpecRow(armRows[0], 0, true)}
          </div>
        </section>
      ),
    });

    armRows.slice(1).forEach((r, idx) => {
      blocks.push({
        id: `p1-4-arm-${idx + 1}`,
        node: (
          <section className="pt-[18px]">
            {renderSpecRow(r, idx + 1, true)}
          </section>
        ),
      });
    });
  } else {
    blocks.push({
      id: "p1-4-empty",
      node: (
        <section className="pt-[20px]">
          <div className="flex justify-start ml-[22px] mb-0">
            <span className="page1-number">5).</span>
            <span className="page1-text jp tracking-[0.1em]">支持柱の仕様</span>
          </div>
        </section>
      ),
    });
  }

  // p1-ohw-*: 6). 架空線の仕様 (tampil di bawah 5). 支持柱の仕様, 2 OHW berdampingan per baris)
  if (hasOverheadWires) {
    const ohwPairs = [];
    for (let i = 0; i < ohwSpecRows.length; i += 2) {
      ohwPairs.push(ohwSpecRows.slice(i, i + 2));
    }

    const renderOhwPairRow = (pair) => (
      <div className="ml-[44px] grid grid-cols-[210px_210px] gap-x-[35px] w-fit">
        {pair.map((w, pairIdx) => (
          <React.Fragment key={pairIdx}>{renderOhwSpecBlock(w)}</React.Fragment>
        ))}
      </div>
    );

    // Gabungkan judul 6). 架空線の仕様 + baris pertama (wire 1 & 2) agar judul tidak terpisah sendiri
    blocks.push({
      id: "p1-ohw-row-0",
      node: (
        <section className="pt-[20px]">
          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">6).</span>
              <span className="page1-text jp tracking-[0.1em]">
                架空線の仕様
              </span>
            </div>
            {renderOhwPairRow(ohwPairs[0])}
          </div>
        </section>
      ),
    });

    ohwPairs.slice(1).forEach((pair, idx) => {
      blocks.push({
        id: `p1-ohw-row-${idx + 1}`,
        node: <section className="pt-[14px]">{renderOhwPairRow(pair)}</section>,
      });
    });
  }

  // ── 0.5. PAGE 2 BLOCK (2. 仕様略図 — SELALU 1 PAGE TERSENDIRI / DEDICATED) ──
  if (hasSchematicPage) {
    blocks.push({
      id: "p2-schematic",
      dedicatedPage: true,
      renderPage: ({ pageNumber, cover, schematic }) => (
        <SchematicReportPage
          svg={schematic?.svg}
          calculationNumber={cover?.calculationNumber ?? ""}
          pageNumber={pageNumber}
          sectionNumber={2}
          onEdit={schematic?.onEdit}
          onRegenerate={schematic?.onRegenerate}
          isEdited={Boolean(schematic?.isEdited)}
          isGenerating={Boolean(schematic?.isGenerating)}
          isSupported={schematic?.isSupported ?? true}
          unsupportedMessage={schematic?.unsupportedMessage ?? null}
        />
      ),
    });
  }

  // ── 0.75. SECTION 3: 架空線張力の算出 T (hanya tampil jika ada Overhead Wire) ──
  // Nomor otomatis 3., sehingga section tabel pole setelahnya otomatis bergeser ke 4., 5., dst.
  if (hasOverheadWires) {
    const ohwResultList =
      (Array.isArray(officialReport?.overheadWires) &&
      officialReport.overheadWires.length > 0
        ? officialReport.overheadWires
        : null) ||
      (Array.isArray(officialReport?.overhead_wires) &&
      officialReport.overhead_wires.length > 0
        ? officialReport.overhead_wires
        : []);

    const getOhwSpanDisplay = (w) => {
      const rawSpanM =
        w?.spanLengthM ?? w?.span_length_m ?? w?.spanM ?? w?.span_m;
      if (rawSpanM !== undefined && rawSpanM !== null && rawSpanM !== "") {
        return toFixed1(rawSpanM);
      }
      if (w?.span !== undefined && w?.span !== null && w?.span !== "") {
        const n = Number(w.span);
        return Number.isNaN(n)
          ? String(w.span)
          : toFixed1(n > 10 ? n / 1000 : n);
      }
      return "";
    };

    const getOhwSagDisplay = (w) => {
      const rawSag =
        w?.sagRatioPercent ?? w?.sag_ratio_percent ?? w?.saggingRatio;
      return rawSag !== undefined && rawSag !== null && rawSag !== ""
        ? toFixed1(rawSag)
        : "";
    };

    const firstSagDisplay = getOhwSagDisplay(ohwSpecRows[0]);

    const renderOhwTensionBlock = (spec, idx) => {
      const wireName = formatRawVal(
        spec?.name ?? spec?.wireName ?? spec?.wire_name,
        "",
      );
      const matchedResult =
        (ohwResultList[idx] &&
        (!wireName ||
          !ohwResultList[idx]?.name ||
          String(ohwResultList[idx].name).trim().toLowerCase() ===
            wireName.trim().toLowerCase())
          ? ohwResultList[idx]
          : ohwResultList.find(
              (res) =>
                res?.name &&
                wireName &&
                String(res.name).trim().toLowerCase() ===
                  wireName.trim().toLowerCase(),
            )) ||
        ohwResultList[idx] ||
        null;

      const spanDisplay = getOhwSpanDisplay(spec);
      const sagDisplay = getOhwSagDisplay(spec);
      const showWireSag =
        idx > 0 && sagDisplay && sagDisplay !== firstSagDisplay;

      const rawTw =
        matchedResult?.fixedTensionN ??
        matchedResult?.fixed_tension_n ??
        spec?.fixedTensionN ??
        spec?.fixed_tension_n;
      const twDisplay =
        rawTw !== undefined && rawTw !== null && rawTw !== ""
          ? toFixed1(rawTw)
          : "";

      const rawTp =
        matchedResult?.windTensionN ??
        matchedResult?.wind_tension_n ??
        spec?.windTensionN ??
        spec?.wind_tension_n;
      const tpDisplay =
        rawTp !== undefined && rawTp !== null && rawTp !== ""
          ? toFixed1(rawTp)
          : "";

      const rawPw =
        matchedResult?.combinedWindLineLoadNM ??
        matchedResult?.combined_wind_line_load_nm ??
        spec?.combinedWindLineLoadNM ??
        spec?.combined_wind_line_load_nm;
      const pwDisplay =
        rawPw !== undefined && rawPw !== null && rawPw !== ""
          ? toFixed2(rawPw)
          : "";

      const wireNum = idx + 1;

      return (
        <div className="flex flex-col">
          <div className="flex justify-start items-baseline ml-[22px]">
            <span className="jp">■</span>
            <span
              className={
                wireName ? "tracking-[0.05em]" : "jp tracking-[0.05em]"
              }
            >
              {wireName || "架空線"}
            </span>
            <span className="ml-[36px]">
              S = {spanDisplay ? `${spanDisplay} m` : "m"}
            </span>
            {showWireSag && (
              <span className="ml-[18px] jp tracking-[0.05em]">
                (弛度D: {sagDisplay} %)
              </span>
            )}
          </div>

          <div className="flex justify-start ml-[22px] mt-[2px]">
            <span className="page1-number">1).</span>
            <span className="page1-text tracking-[0.1em] jp">固定時</span>
          </div>
          <div className="ml-[28px]">
            Tw{wireNum} = w・S<sup>2</sup>/(8・D) ={" "}
            {twDisplay ? `${twDisplay} N` : "N"}
          </div>

          <div className="flex justify-start ml-[22px] mt-[14px]">
            <span className="page1-number">2).</span>
            <span className="page1-text tracking-[0.1em] jp">風圧時</span>
          </div>
          <div className="ml-[28px]">
            Tp{wireNum} = pw{wireNum}・S<sup>2</sup>/(8・D) ={" "}
            {tpDisplay ? `${tpDisplay} N` : "N"}
          </div>
          <div className="ml-[28px]">
            <span className="jp">∴</span>pw{wireNum} = {"{"}w<sup>2</sup>
            +(q・C・
            <span className="jp">φ</span>)<sup>2</sup>
            {"}"}
            <sup>0.5</sup> = {pwDisplay ? `${pwDisplay} N/m` : "N/m"}
          </div>
        </div>
      );
    };

    const ohwTensionSectionNumber = 3 + sectionCounter++;

    // Gabungkan judul 3. 架空線張力の算出 T + OHW pertama agar judul tidak terpisah sendiri
    blocks.push({
      id: "ohw-tension-0",
      ptValue: 40,
      node: (
        <section className="pt-[40px]">
          <h2 className="page1-title">
            <span className="page1-number">{ohwTensionSectionNumber}.</span>
            <span className="page1-text tracking-[0.1em] jp">
              架空線張力の算出
            </span>
            <span className="page1-text ml-[14px]">T</span>
            <span className="page1-text ml-[28px] jp tracking-[0.05em]">
              (架空線の弛度Dは、スパンS{" "}
              {firstSagDisplay ? `${firstSagDisplay} %` : "%"} と仮定する。)
            </span>
          </h2>
          {renderOhwTensionBlock(ohwSpecRows[0], 0)}
        </section>
      ),
    });

    ohwSpecRows.slice(1).forEach((spec, idx) => {
      blocks.push({
        id: `ohw-tension-${idx + 1}`,
        node: (
          <section className="pt-[16px]">
            {renderOhwTensionBlock(spec, idx + 1)}
          </section>
        ),
      });
    });
  }

  // ── 0.9. SECTION ARM: 照明アーム-1の検討, 照明アーム-2の検討, ... (hanya tampil jika ada data.arms) ──
  const reportArms = Array.isArray(officialReport?.arms)
    ? officialReport.arms
    : [];
  const geometryArms = Array.isArray(officialReport?.geometry?.arms)
    ? officialReport.geometry.arms
    : [];

  if (reportArms.length > 0) {
    reportArms.forEach((arm, armIndex) => {
      const armSuffix = armIndex + 1;
      const armVarSuffix = `A${armSuffix}`;
      const geomArm = geometryArms[armIndex] || {};
      const loads = Array.isArray(arm?.loads) ? arm.loads : [];

      const armDia = formatRawVal(
        geomArm.diameterMm ??
          arm?.specification?.diameterMm ??
          arm?.diameterMm,
      );
      const armThk = formatRawVal(
        geomArm.thicknessMm ??
          arm?.specification?.thicknessMm ??
          arm?.thicknessMm,
      );
      const armMaterial =
        geomArm.materialName ??
        arm?.specification?.materialName ??
        arm?.materialName ??
        "";
      const armZ = formatRawVal(
        arm?.specification?.sectionModulusCm3 ??
          arm?.sectionModulusCm3 ??
          geomArm.sectionModulusCm3,
      );

      const armFixLoadVal = arm?.totalFixLoadN ?? arm?.verticalLoadN;
      const armWindLoadVal =
        arm?.windLoadN ?? arm?.totalWindLoadN ?? arm?.horizontalLoadN;
      const armMwDisplay = toFixed1(
        arm?.totalFixLoadMomentNm ?? arm?.fixLoadMomentNm,
      );
      const armMpDisplay = toFixed1(
        arm?.totalWindMomentNm ?? arm?.windMomentNm,
      );
      const armMmaxDisplay = toFixed1(arm?.bendingMomentNm);
      const armCalcStress = toFixed1(arm?.calculatedStressNMm2);
      const armAllowStress =
        arm?.allowableStressNMm2 != null
          ? String(Math.round(Number(arm.allowableStressNMm2)))
          : officialReport?.allowableStressNMm2 != null
            ? String(Math.round(Number(officialReport.allowableStressNMm2)))
            : "";
      const armUtilRatio = formatRawVal(arm?.utilizationRatio);
      const isArmOk =
        arm?.status === "ok" ||
        (arm?.status !== "ng" &&
          arm?.utilizationRatio != null &&
          Number(arm.utilizationRatio) <= 1.0);

      // arm-*-1: Header 照明アーム-{n}の検討 + 1). 荷重計算
      blocks.push({
        id: `arm-${armSuffix}-1`,
        ptValue: 40,
        node: (
          <section className="pt-[40px]">
            <h2 className="page1-title">
              <span className="page1-number">{3 + sectionCounter++}.</span>
              <span className="page1-text tracking-[0.1em] jp">
                照明アーム-{armSuffix}の検討
              </span>
              <span className="page1-text ml-[18px] jp">φ</span>
              <span className="page1-text">{armDia}</span>
              <span className="page1-text px-[2px] text-[10.5pt]">×</span>
              <span className="page1-text">t{armThk}</span>
              <span className="page1-text ml-[20px]">{armMaterial}</span>
              <span className="page1-text ml-[20px]">
                Z = {armZ} cm<sup>3</sup>
              </span>
            </h2>

            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">1).</span>
                <span className="page1-text tracking-[0.1em] jp">荷重計算</span>
              </div>

              <div className="ml-[25px]">
                <table className="tables-pages">
                  <thead>
                    <tr className="tracking-[0.1em] jp">
                      <th className="col-num" rowSpan={2}></th>
                      <th rowSpan={2}>名 称</th>
                      <th className="col-left" colSpan={1}>
                        単位重量
                      </th>
                      <th className="col-left" rowSpan={2}>
                        個数
                      </th>
                      <th className="col-left" rowSpan={1}>
                        固定荷重
                      </th>
                      <th className="col-gap"></th>
                      <th className="col-right" colSpan={1}>
                        受風面積
                      </th>
                      <th className="col-right" colSpan={1}>
                        風力係数
                      </th>
                      <th className="col-right" colSpan={1}>
                        単位風荷重
                      </th>
                      <th className="col-right" colSpan={1}>
                        個数
                      </th>
                      <th className="col-right" colSpan={1}>
                        風荷重
                      </th>
                    </tr>

                    <tr>
                      <th className="col-left">W(N)</th>
                      <th className="col-left">(N)</th>
                      <th className="col-gap"></th>
                      <th className="col-right">
                        (m<sup>2</sup>)
                      </th>
                      <th className="col-right">C</th>
                      <th className="col-right">P(N)</th>
                      <th className="tracking-[0.1em] jp">(受風物)</th>
                      <th className="col-right">(N)</th>
                    </tr>
                  </thead>

                  <tbody>
                    {loads.map((load, i) => {
                      const unitWeightVal =
                        load.unitWeightN ??
                        (load.fixLoadN != null && load.quantity
                          ? Number(load.fixLoadN) / Number(load.quantity)
                          : "");
                      const areaVal =
                        load.projectedAreaM2 ??
                        load.projectedAreaPerUnitM2 ??
                        "";
                      const unitWindLoadVal =
                        load.windLoadPerUnitN ??
                        (load.windLoadN != null && load.quantity
                          ? Number(load.windLoadN) / Number(load.quantity)
                          : "");

                      return (
                        <tr key={i}>
                          <td className="col-num">{i + 1}</td>
                          <td className="col-1 tracking-[0.1em] jp">
                            {load.name ?? ""}
                          </td>
                          <td className="col-left">
                            {toFixed1(unitWeightVal)}
                          </td>
                          <td className="col-left">
                            {formatRawVal(load.quantity)}
                          </td>
                          <td className="col-left">
                            {toFixed1(load.fixLoadN)}
                          </td>
                          <td className="col-gap"></td>
                          <td className="col-right">{toFixed3(areaVal)}</td>
                          <td className="col-right">
                            {toFixed1(load.windCoefficient)}
                          </td>
                          <td className="col-right">
                            {toFixed1(unitWindLoadVal)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(load.windQuantity ?? load.quantity)}
                          </td>
                          <td className="col-right">
                            {toFixed1(load.windLoadN)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr>
                      <td className="col-num"></td>
                      <td className="col-1-tf"></td>
                      <td colSpan={2} className="tfoot-title col-left">
                        <span className="tracking-[0.1em] jp">鉛直力 </span>N
                        {armVarSuffix}=
                      </td>
                      <td className="tfoot-value col-left">
                        {toFixed1(armFixLoadVal)}
                      </td>
                      <td className="col-gap"></td>
                      <td colSpan={4} className="tfoot-title col-right">
                        <span className="tracking-[0.1em] jp">水平力 </span>
                        Pmax{armVarSuffix}=
                      </td>
                      <td colSpan={1} className="tfoot-value col-right">
                        {toFixed1(armWindLoadVal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        ),
      });

      // arm-*-2: 2). 固定時曲げモーメント
      blocks.push({
        id: `arm-${armSuffix}-2`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">2).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  固定時曲げモーメント
                </span>
              </div>
              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px]">Mw{armVarSuffix} =</span>
                <span>{armMwDisplay ? `${armMwDisplay} N・m` : "N・m"}</span>
              </div>
            </div>
          </section>
        ),
      });

      // arm-*-3: 3). 風時曲げモーメント
      blocks.push({
        id: `arm-${armSuffix}-3`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">3).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  風時曲げモーメント
                </span>
              </div>
              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px]">Mp{armVarSuffix} =</span>
                <span>{armMpDisplay ? `${armMpDisplay} N・m` : "N・m"}</span>
              </div>
            </div>
          </section>
        ),
      });

      // arm-*-4: 4). 合成曲げモーメント
      blocks.push({
        id: `arm-${armSuffix}-4`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">4).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  合成曲げモーメント
                </span>
              </div>
              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px]">
                  Mmax{armVarSuffix} = (Mw{armVarSuffix}
                  <sup>2</sup>+Mp{armVarSuffix}
                  <sup>2</sup>)<sup>0.5</sup> =
                </span>
                <span>
                  {armMmaxDisplay ? `${armMmaxDisplay} N・m` : "N・m"}
                </span>
              </div>
            </div>
          </section>
        ),
      });

      // arm-*-5: 5). 曲げ応力度
      blocks.push({
        id: `arm-${armSuffix}-5`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">5).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  曲げ応力度
                </span>
              </div>

              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px] tracking-[0.1em]">cσb =</span>
                <span className="mr-[8px]">M{armVarSuffix}/Z =</span>
                <span>
                  {armCalcStress} N/mm<sup>2</sup>
                </span>
              </div>

              <div className="ml-[68px] leading-none inline-block">
                <div className="inline-block">
                  <div className="flex items-center whitespace-nowrap">
                    <div className="flex flex-col items-center">
                      <div className="border-b border-black pb-[3px] tracking-[0.1em] px-1.5">
                        cσb
                      </div>
                      <div className="mt-[3px] tracking-[0.05em]">sfb</div>
                    </div>
                    <div className="mx-2">=</div>
                    <div className="flex flex-col items-center">
                      <div className="border-b border-black pb-[3px] px-1.5">
                        {armCalcStress}
                      </div>
                      <div className="mt-[3px]">{armAllowStress}</div>
                    </div>
                    <div className="mx-2">=</div>
                    <div className="flex items-center">
                      <span>{armUtilRatio}</span>
                      <span className="mx-3.5">{isArmOk ? "<" : ">"}</span>
                      <span className="pr-4">
                        {armUtilRatio
                          ? `1.0・・・${isArmOk ? "O.K" : "N.G"}`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-black mt-[3px] w-full"></div>
                </div>
              </div>
            </div>
          </section>
        ),
      });
    });
  }

  // ── 1. JIKA TERSEDIA OFFICIAL REPORT DARI BACKEND (/runs/{runId}/report) ──
  const sections = officialReport?.sections;
  const foundation = officialReport?.foundation;

  if (sections && Array.isArray(sections) && sections.length > 0) {
    const armMwRefLabel =
      reportArms.length > 0
        ? reportArms.map((_, i) => `MwA${i + 1}`).join("+")
        : "MwA1";

    sections.forEach((s, index) => {
      const suffix = index + 1;
      const rows = s.rows || [];
      const sectionHasOhw =
        rows.some((r) => r?.kind === "overhead_wire") ||
        (s.wireTensionMomentNm != null && Number(s.wireTensionMomentNm) > 0);
      const sectionHasArm =
        rows.some(
          (r) =>
            r?.kind === "arm" ||
            r?.kind === "arm_object" ||
            r?.kind === "arm_body",
        ) ||
        (s.armFixLoadMomentNm != null && Number(s.armFixLoadMomentNm) > 0);
      const hasCombinedMoment = sectionHasArm || sectionHasOhw;
      const tablePmaxVal = sectionHasOhw
        ? (s.windLoadN ?? s.horizontalLoadN)
        : s.horizontalLoadN;

      // c1 = (Consideration of pillars) & 荷重計算 (Load calculation)
      blocks.push({
        id: `c1-${suffix}`,
        ptValue: 40,
        node: (
          <section className="pt-[40px]">
            <h2 className="page1-title">
              <span className="page1-number">{3 + sectionCounter++}.</span>
              <span className="page1-text tracking-[0.1em] jp">
                支持柱-{suffix}の検討
              </span>
              <span className="page1-text ml-[18px] jp">φ</span>
              <span className="page1-text">{formatRawVal(s.diameterMm)}</span>
              <span className="page1-text px-[2px] text-[10.5pt]">×</span>
              <span className="page1-text">t{formatRawVal(s.thicknessMm)}</span>
              <span className="page1-text ml-[20px]">
                {s.materialName || ""}
              </span>
              <span className="page1-text ml-[20px]">
                Z = {formatRawVal(s.sectionModulusCm3)} cm<sup>3</sup>
              </span>
            </h2>

            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">1).</span>
                <span className="page1-text tracking-[0.1em] jp">荷重計算</span>
              </div>

              <div className="ml-[25px]">
                <table className="tables-pages">
                  <thead>
                    <tr className="tracking-[0.1em] jp">
                      <th className="col-num" rowSpan={2}></th>
                      <th rowSpan={2}>名 称</th>
                      <th className="col-left" colSpan={1}>
                        単位重量
                      </th>
                      <th className="col-left" rowSpan={2}>
                        個数
                      </th>
                      <th className="col-left" rowSpan={1}>
                        固定荷重
                      </th>
                      <th className="col-gap"></th>
                      <th className="col-right" colSpan={1}>
                        受風面積
                      </th>
                      <th className="col-right" colSpan={1}>
                        風力係数
                      </th>
                      <th className="col-right" colSpan={1}>
                        単位風荷重
                      </th>
                      <th className="col-right" colSpan={1}>
                        個数
                      </th>
                      <th className="col-right" colSpan={1}>
                        風荷重
                      </th>
                    </tr>

                    <tr>
                      <th className="col-left">W(N)</th>
                      <th className="col-left">(N)</th>
                      <th className="col-gap"></th>
                      <th className="col-right">
                        (m<sup>2</sup>)
                      </th>
                      <th className="col-right">C</th>
                      <th className="col-right">P(N)</th>
                      <th className="tracking-[0.1em] jp">(受風物)</th>
                      <th className="col-right">(N)</th>
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((row, i) => {
                      const unitWeightVal =
                        row.unitWeightN ??
                        (row.fixLoadN != null && row.quantity
                          ? Number(row.fixLoadN) / Number(row.quantity)
                          : "");

                      const areaVal =
                        row.projectedAreaM2 ?? row.projectedAreaPerUnitM2 ?? "";

                      const unitWindLoadVal =
                        row.windLoadPerUnitN ??
                        (row.windLoadN != null && row.quantity
                          ? Number(row.windLoadN) / Number(row.quantity)
                          : "");

                      return (
                        <tr key={i}>
                          <td className="col-num">{i + 1}</td>
                          <td className="col-1 tracking-[0.1em] jp">
                            {row.name ?? ""}
                          </td>
                          <td className="col-left">
                            {toFixed1(unitWeightVal)}
                          </td>
                          <td className="col-left">
                            {formatRawVal(row.quantity)}
                          </td>
                          <td className="col-left">{toFixed1(row.fixLoadN)}</td>
                          <td className="col-gap"></td>
                          <td className="col-right">{toFixed3(areaVal)}</td>
                          <td className="col-right">
                            {toFixed1(row.windCoefficient)}
                          </td>
                          <td className="col-right">
                            {toFixed1(unitWindLoadVal)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.windQuantity ?? row.quantity)}
                          </td>
                          <td className="col-right">
                            {toFixed1(row.windLoadN)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr>
                      <td className="col-num"></td>
                      <td className="col-1-tf"></td>
                      <td colSpan={2} className="tfoot-title col-left">
                        <span className="tracking-[0.1em] jp">鉛直力 </span>N
                        {suffix}=
                      </td>
                      <td className="tfoot-value col-left">
                        {toFixed1(s.verticalLoadN)}
                      </td>
                      <td className="col-gap"></td>
                      <td colSpan={4} className="tfoot-title col-right">
                        <span className="tracking-[0.1em] jp">水平力 </span>
                        Pmax{suffix}=
                      </td>
                      <td colSpan={1} className="tfoot-value col-right">
                        {toFixed1(tablePmaxVal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {sectionHasOhw && (
                  <div className="mt-[1px] ml-[35px] jp tracking-[0.05em]">
                    (支持柱の負担する架空線の重量及び、風荷重はスパンの半分を負担するものとする。)
                  </div>
                )}
              </div>
            </div>
          </section>
        ),
      });

      let subNum = 2;

      // Jika section memiliki arm, tambahkan sub 固定時曲げモーメント tepat sebelum Mp
      if (sectionHasArm) {
        const mwSubNumber = subNum++;
        const rawMwVal = s.armFixLoadMomentNm;
        const mwDisplay =
          rawMwVal !== undefined && rawMwVal !== null && rawMwVal !== ""
            ? toFixed1(rawMwVal)
            : "";

        blocks.push({
          id: `c2-mw-${suffix}`,
          node: (
            <section className="pt-[20px]">
              <div className="flex flex-col">
                <div className="flex justify-start ml-[22px] mb-0">
                  <span className="page1-number">{mwSubNumber}).</span>
                  <span className="page1-text tracking-[0.1em] jp">
                    固定時曲げモーメント
                  </span>
                </div>
                <div className="flex justify-start ml-[44px]">
                  <span className="mr-[8px]">
                    Mw{suffix} = {armMwRefLabel} =
                  </span>
                  <span>{mwDisplay ? `${mwDisplay} N・m` : "N・m"}</span>
                </div>
              </div>
            </section>
          ),
        });
      }

      // c2 = 風時曲げモーメント (Bending Moment due to Wind — ambil dari ordinaryWindMomentNm)
      const mpSubNumber = subNum++;
      const rawMpVal =
        s.ordinaryWindMomentNm ??
        s.windBendingMomentNm ??
        s.wind_bending_moment_nm ??
        s.windMomentNm ??
        s.wind_moment_nm ??
        (!hasCombinedMoment ? s.bendingMomentNm : undefined);
      const mpDisplay =
        rawMpVal !== undefined && rawMpVal !== null && rawMpVal !== ""
          ? toFixed1(rawMpVal)
          : "";

      blocks.push({
        id: `c2-${suffix}`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">{mpSubNumber}).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  風時曲げモーメント
                </span>
              </div>
              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px]">Mp{suffix} =</span>
                <span>{mpDisplay ? `${mpDisplay} N・m` : "N・m"}</span>
              </div>
            </div>
          </section>
        ),
      });

      // Jika section mengandung OHW, tambahkan sub 架空線張力による曲げモーメント (MT)
      if (sectionHasOhw) {
        const mtSubNumber = subNum++;
        const rawMtVal =
          s.wireTensionMomentNm ??
          s.wire_tension_moment_nm ??
          s.tensionMomentNm ??
          s.tension_moment_nm ??
          s.windTensionMomentNm ??
          s.wind_tension_moment_nm;
        const mtDisplay =
          rawMtVal !== undefined && rawMtVal !== null && rawMtVal !== ""
            ? toFixed1(rawMtVal)
            : "";

        blocks.push({
          id: `c2-mt-${suffix}`,
          node: (
            <section className="pt-[20px]">
              <div className="flex flex-col">
                <div className="flex justify-start ml-[22px] mb-0">
                  <span className="page1-number">{mtSubNumber}).</span>
                  <span className="page1-text tracking-[0.1em] jp">
                    架空線張力による曲げモーメント
                  </span>
                </div>
                <div className="flex justify-start ml-[44px]">
                  <span className="mr-[8px]">MT{suffix} =</span>
                  <span>{mtDisplay ? `${mtDisplay} N・m` : "N・m"}</span>
                </div>
              </div>
            </section>
          ),
        });
      }

      // Jika section mengandung Arm dan/atau OHW, tambahkan sub 合成曲げモーメント (Mmax = bendingMomentNm)
      if (hasCombinedMoment) {
        const mmaxSubNumber = subNum++;
        const mmaxDisplay =
          s.bendingMomentNm !== undefined &&
          s.bendingMomentNm !== null &&
          s.bendingMomentNm !== ""
            ? toFixed1(s.bendingMomentNm)
            : "";

        blocks.push({
          id: `c2-mmax-${suffix}`,
          node: (
            <section className="pt-[20px]">
              <div className="flex flex-col">
                <div className="flex justify-start ml-[22px] mb-0">
                  <span className="page1-number">{mmaxSubNumber}).</span>
                  <span className="page1-text tracking-[0.1em] jp">
                    合成曲げモーメント
                  </span>
                </div>
                <div className="flex justify-start ml-[44px]">
                  <span className="mr-[8px]">
                    Mmax{suffix} ={" "}
                    {sectionHasArm && sectionHasOhw ? (
                      <>
                        {"{"}Mw{suffix}
                        <sup>2</sup>+Mp{suffix}
                        <sup>2</sup>+MT{suffix}
                        <sup>2</sup>
                        {"}"}
                        <sup>0.5</sup> =
                      </>
                    ) : sectionHasArm ? (
                      <>
                        (Mw{suffix}
                        <sup>2</sup>+Mp{suffix}
                        <sup>2</sup>)<sup>0.5</sup> =
                      </>
                    ) : (
                      <>
                        {"{"}Mp{suffix}
                        <sup>2</sup>+MT{suffix}
                        <sup>2</sup>
                        {"}"}
                        <sup>0.5</sup> =
                      </>
                    )}
                  </span>
                  <span>{mmaxDisplay ? `${mmaxDisplay} N・m` : "N・m"}</span>
                </div>
              </div>
            </section>
          ),
        });
      }

      // c3 = 曲げ応力度 (Bending Stress)
      const stressSubNumber = subNum++;
      const calcStress = toFixed1(s.calculatedStressNMm2);
      const allowStress =
        s.allowableStressNMm2 != null
          ? String(Math.round(Number(s.allowableStressNMm2)))
          : officialReport?.allowableStressNMm2 != null
            ? String(Math.round(Number(officialReport.allowableStressNMm2)))
            : "";
      const utilRatio = formatRawVal(s.utilizationRatio);
      const isOk =
        s.status === "ok" ||
        (s.status !== "ng" &&
          s.utilizationRatio != null &&
          Number(s.utilizationRatio) <= 1.0);

      blocks.push({
        id: `c3-${suffix}`,
        node: (
          <section className="pt-[20px]">
            <div className="flex flex-col">
              <div className="flex justify-start ml-[22px] mb-0">
                <span className="page1-number">{stressSubNumber}).</span>
                <span className="page1-text tracking-[0.1em] jp">
                  曲げ応力度
                </span>
              </div>

              <div className="flex justify-start ml-[44px]">
                <span className="mr-[8px] tracking-[0.1em]">cσb =</span>
                <span className="mr-[8px]">
                  {hasCombinedMoment ? `Mmax${suffix}/Z =` : `Mp${suffix}/Z =`}
                </span>
                <span>
                  {calcStress} N/mm<sup>2</sup>
                </span>
              </div>

              <div className="ml-[68px] leading-none inline-block">
                <div className="inline-block">
                  <div className="flex items-center whitespace-nowrap">
                    <div className="flex flex-col items-center">
                      <div className="border-b border-black pb-[3px] tracking-[0.1em] px-1.5">
                        cσb
                      </div>
                      <div className="mt-[3px] tracking-[0.05em]">sfb</div>
                    </div>
                    <div className="mx-2">=</div>
                    <div className="flex flex-col items-center">
                      <div className="border-b border-black pb-[3px] px-1.5">
                        {calcStress}
                      </div>
                      <div className="mt-[3px]">{allowStress}</div>
                    </div>
                    <div className="mx-2">=</div>
                    <div className="flex items-center">
                      <span>{utilRatio}</span>
                      <span className="mx-3.5">{isOk ? "<" : ">"}</span>
                      <span className="pr-4">
                        {utilRatio ? `1.0・・・${isOk ? "O.K" : "N.G"}` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-black mt-[3px] w-full"></div>
                </div>
              </div>
            </div>
          </section>
        ),
      });
    });

    // c4 = 基礎部に加わる応力 (Stress applied to the foundation)
    const fVert =
      foundation?.verticalLoadN ?? sections[sections.length - 1]?.verticalLoadN;
    const fHoriz =
      foundation?.horizontalLoadN ??
      sections[sections.length - 1]?.horizontalLoadN;
    const fMoment =
      foundation?.bendingMomentNm ??
      sections[sections.length - 1]?.bendingMomentNm;

    blocks.push({
      id: "c4",
      ptValue: 40,
      node: (
        <section className="pt-[40px]">
          <h2 className="page1-title">
            <span className="page1-number">{3 + sectionCounter++}.</span>
            <span className="page1-text tracking-[0.1em] jp">
              基礎部に加わる応力
            </span>
          </h2>

          <div className="flex justify-start ml-[22px]">
            <div className="flex flex-col mb-0 mr-8">
              <div className="page1-text tracking-[0.1em] jp">・鉛直力</div>
              <div className="page1-text tracking-[0.1em] jp">・水平力</div>
              <div className="page1-text tracking-[0.1em] jp">
                ・曲げモーメント
              </div>
            </div>
            <div className="flex flex-col mb-0 mr-1">
              <div className="page1-text">N</div>
              <div className="page1-text">P</div>
              <div className="page1-text">M</div>
            </div>
            <div className="flex flex-col mb-0 mr-1">
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
            </div>
            <div className="flex flex-col mb-0">
              <div className="page1-text">{toFixed1(fVert)} N</div>
              <div className="page1-text">
                {hasOverheadWires ? (
                  <>{toFixed1(fHoriz)} N</>
                ) : (
                  <>{toFixed1(fHoriz)} N</>
                )}
              </div>
              <div className="page1-text">{toFixed1(fMoment)} N・m</div>
            </div>
          </div>
        </section>
      ),
    });

    // Dedicated standalone page: ■BOX開口部断面性能の算定 (hanya tampil bila data opening tersedia dari BE)
    if (officialReport?.opening) {
      blocks.push(createOpeningBoxDedicatedBlock(officialReport));
    }

    return blocks;
  }

  // ── 2. FALLBACK KALAU DATA RESMI BELUM TERSEDIA ──
  // Pure data input/kalkulasi tanpa nilai dummy palsu (tanpa 149.6, 185.9, 709.8, 1596.0, dll.)
  results?.forEach((r, index) => {
    const rows = getRowsForStep(index, results, resultsDo, poleConfig);
    const suffix = index + 1;

    // c1 = (Consideration of pillars) & 荷重計算 (Load calculation)
    blocks.push({
      id: `c1-${suffix}`,
      ptValue: 40,
      node: (
        <section className="pt-[40px]">
          <h2 className="page1-title">
            <span className="page1-number">{3 + sectionCounter++}.</span>
            <span className="page1-text tracking-[0.1em] jp">
              支持柱-{suffix}の検討
            </span>
            <span className="page1-text ml-[18px] jp">φ</span>
            <span className="page1-text">{formatRawVal(r?.lowerDiameter)}</span>
            <span className="page1-text px-[2px] text-[10.5pt]">×</span>
            <span className="page1-text">
              t{formatRawVal(r?.lowerThickness)}
            </span>
            <span className="page1-text ml-[20px]">{r?.material ?? ""}</span>
            <span className="page1-text ml-[20px]">
              Z = {formatRawVal(r?.sectionModulus)} cm<sup>3</sup>
            </span>
          </h2>

          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">1).</span>
              <span className="page1-text tracking-[0.1em] jp">荷重計算</span>
            </div>

            <div className="ml-[25px]">
              <table className="tables-pages">
                <thead>
                  <tr className="tracking-[0.1em] jp">
                    <th className="col-num" rowSpan={2}></th>
                    <th rowSpan={2}>名 称</th>
                    <th className="col-left" colSpan={1}>
                      単位重量
                    </th>
                    <th className="col-left" rowSpan={2}>
                      個数
                    </th>
                    <th className="col-left" rowSpan={1}>
                      固定荷重
                    </th>
                    <th className="col-gap"></th>
                    <th className="col-right" colSpan={1}>
                      受風面積
                    </th>
                    <th className="col-right" colSpan={1}>
                      風力係数
                    </th>
                    <th className="col-right" colSpan={1}>
                      単位風荷重
                    </th>
                    <th className="col-right" colSpan={1}>
                      個数
                    </th>
                    <th className="col-right" colSpan={1}>
                      風荷重
                    </th>
                  </tr>

                  <tr>
                    <th className="col-left">W(N)</th>
                    <th className="col-left">(N)</th>
                    <th className="col-gap"></th>
                    <th className="col-right">
                      (m<sup>2</sup>)
                    </th>
                    <th className="col-right">C</th>
                    <th className="col-right">P(N)</th>
                    <th className="tracking-[0.1em] jp">(受風物)</th>
                    <th className="col-right">(N)</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i}>
                      <td className="col-num">{i + 1}</td>

                      {row.type === "do" && (
                        <>
                          <td className="col-1 tracking-[0.1em] jp">
                            {row.data.name ?? ""}
                          </td>
                          <td className="col-left">
                            {formatRawVal(
                              row.data.unitWeight ?? row.data.fixLoad,
                            )}
                          </td>
                          <td className="col-left">
                            {formatRawVal(row.data.quantity)}
                          </td>
                          <td className="col-left">
                            {formatRawVal(row.data.fixLoad)}
                          </td>
                          <td className="col-gap"></td>
                          <td className="col-right">
                            {formatRawVal(row.data.frontArea)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.data.cf)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(
                              row.data.windLoadPerUnit ??
                                row.data.windLoadAreaFront,
                            )}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.data.quantity)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(
                              row.data.windLoad ?? row.data.windLoadAreaFront,
                            )}
                          </td>
                        </>
                      )}

                      {row.type === "pole" && (
                        <>
                          <td className="col-1 tracking-[0.1em] jp">
                            {row.data.name ?? ""}
                          </td>
                          <td className="col-left">
                            {formatRawVal(
                              row.data.unitWeight ?? row.data.fixLoad,
                            )}
                          </td>
                          <td className="col-left">
                            {formatRawVal(row.data.quantity)}
                          </td>
                          <td className="col-left">
                            {formatRawVal(row.data.fixLoad)}
                          </td>
                          <td className="col-gap"></td>
                          <td className="col-right">
                            {formatRawVal(row.data.frontArea)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.data.cf)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(
                              row.data.windLoadPerUnit ?? row.data.windLoad,
                            )}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.data.quantity)}
                          </td>
                          <td className="col-right">
                            {formatRawVal(row.data.windLoad)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr>
                    <td className="col-num"></td>
                    <td className="col-1-tf"></td>
                    <td colSpan={2} className="tfoot-title col-left">
                      <span className="tracking-[0.1em] jp">鉛直力 </span>N
                      {index + 1}=
                    </td>
                    <td className="tfoot-value col-left">
                      {formatRawVal(r?.verticalLoadN ?? r?.totalVerticalLoad)}
                    </td>
                    <td className="col-gap"></td>
                    <td colSpan={4} className="tfoot-title col-right">
                      <span className="tracking-[0.1em] jp">水平力 </span>
                      Pmax{index + 1}=
                    </td>
                    <td colSpan={1} className="tfoot-value col-right">
                      {formatRawVal(
                        r?.horizontalLoadN ?? r?.totalHorizontalLoad,
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </section>
      ),
    });

    // c2 = 風時曲げモーメント (Bending Moment due to Wind)
    blocks.push({
      id: `c2-${suffix}`,
      node: (
        <section className="pt-[20px]">
          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">2).</span>
              <span className="page1-text tracking-[0.1em] jp">
                風時曲げモーメント
              </span>
            </div>

            <div className="flex justify-start ml-[44px]">
              <span className="mr-[8px]">Mp{index + 1} =</span>
              <span>
                {formatRawVal(r?.bendingMomentNm ?? r?.bendingMoment)} N・m
              </span>
            </div>
          </div>
        </section>
      ),
    });

    // c3 = 曲げ応力度 (Bending Stress)
    const calcStress = formatRawVal(
      r?.calculatedStressNMm2 ?? r?.bendingStress,
    );
    const allowStress = formatRawVal(
      r?.allowableStressNMm2 ?? r?.allowableStress,
    );
    const utilRatio = formatRawVal(r?.utilizationRatio ?? r?.safetyRatio);
    const isOk =
      r?.status === "ok" ||
      (r?.utilizationRatio != null && Number(r.utilizationRatio) <= 1.0) ||
      (r?.safetyRatio != null && Number(r.safetyRatio) <= 1.0);

    blocks.push({
      id: `c3-${suffix}`,
      node: (
        <section className="pt-[20px]">
          <div className="flex flex-col">
            <div className="flex justify-start ml-[22px] mb-0">
              <span className="page1-number">3).</span>
              <span className="page1-text tracking-[0.1em] jp">曲げ応力度</span>
            </div>

            <div className="flex justify-start ml-[44px]">
              <span className="mr-[8px] tracking-[0.1em]">cσb =</span>
              <span className="mr-[8px]">Mp{index + 1}/Z =</span>
              <span>
                {calcStress} N/mm<sup>2</sup>
              </span>
            </div>

            <div className="ml-[68px] leading-none inline-block">
              <div className="inline-block">
                <div className="flex items-center whitespace-nowrap">
                  <div className="flex flex-col items-center">
                    <div className="border-b border-black pb-[3px] tracking-[0.1em] px-1.5">
                      cσb
                    </div>
                    <div className="mt-[3px] tracking-[0.05em]">sfb</div>
                  </div>
                  <div className="mx-2">=</div>
                  <div className="flex flex-col items-center">
                    <div className="border-b border-black pb-[3px] px-1.5">
                      {calcStress}
                    </div>
                    <div className="mt-[3px]">{allowStress}</div>
                  </div>
                  <div className="mx-2">=</div>
                  <div className="flex items-center">
                    <span>{utilRatio}</span>
                    <span className="mx-3.5">&lt;</span>
                    <span className="pr-4">
                      {utilRatio ? `1.0・・・${isOk ? "O.K" : "N.G"}` : ""}
                    </span>
                  </div>
                </div>
                <div className="border-t border-black mt-[3px] w-full"></div>
              </div>
            </div>
          </div>
        </section>
      ),
    });
  });

  // c4 = 基礎部に加わる応力 (Stress applied to the foundation)
  const lastSection = results?.[results.length - 1];
  const fVert = formatRawVal(
    foundation?.verticalLoadN ?? lastSection?.verticalLoadN,
  );
  const fHoriz = formatRawVal(
    foundation?.horizontalLoadN ?? lastSection?.horizontalLoadN,
  );
  const fMoment = formatRawVal(
    foundation?.bendingMomentNm ?? lastSection?.bendingMomentNm,
  );

  if (results && results.length > 0) {
    blocks.push({
      id: "c4",
      ptValue: 40,
      node: (
        <section className="pt-[40px]">
          <h2 className="page1-title">
            <span className="page1-number">{3 + sectionCounter++}.</span>
            <span className="page1-text tracking-[0.1em] jp">
              基礎部に加わる応力
            </span>
          </h2>

          <div className="flex justify-start ml-[22px]">
            <div className="flex flex-col mb-0 mr-8">
              <div className="page1-text tracking-[0.1em] jp">・鉛直力</div>
              <div className="page1-text tracking-[0.1em] jp">・水平力</div>
              <div className="page1-text tracking-[0.1em] jp">
                ・曲げモーメント
              </div>
            </div>
            <div className="flex flex-col mb-0 mr-1">
              <div className="page1-text">N</div>
              <div className="page1-text">P</div>
              <div className="page1-text">M</div>
            </div>
            <div className="flex flex-col mb-0 mr-1">
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
              <div className="page1-text">=</div>
            </div>
            <div className="flex flex-col mb-0">
              <div className="page1-text">{fVert} N</div>
              <div className="page1-text">{fHoriz} N</div>
              <div className="page1-text">{fMoment} N・m</div>
            </div>
          </div>
        </section>
      ),
    });

    // Dedicated standalone page: ■BOX開口部断面性能の算定 (hanya tampil bila data opening tersedia dari BE)
    if (officialReport?.opening) {
      blocks.push(createOpeningBoxDedicatedBlock(officialReport));
    }
  }

  return blocks;
};
