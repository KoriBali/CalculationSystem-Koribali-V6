import React, { useRef, useMemo, useState, useLayoutEffect } from "react";
import { createBlocks } from "./LightingPoleBlock";
import { paginateA4LightingPole } from "../../../hooks/useReportPagination";
import LightingPoleReportContent from "./LightingPoleReportContent";
import "../../../styles/report.css";

export default function LightingPoleReport({
  cover,
  condition,
  poleConfig,
  results,
  resultsDo,
  overheadWires = [],
  schematicSvg,
  isSchematicEdited,
  isSchematicGenerating,
  isSchematicSupported = true,
  schematicUnsupportedReason = null,
  onEditSchematic,
  onRegenerateSchematic,
  onEditCoverField,
  officialReport,
}) {
  const hasSchematicPage = Boolean(
    schematicSvg || isSchematicGenerating || !isSchematicSupported,
  );

  // Stabilkan reference `condition` berdasarkan nilai field yang dipakai Page 1
  // agar re-render ReportView (mis. buka modal edit cover / schematic) tidak memicu re-measure ulang
  const conditionKey = [
    condition?.designStandard ?? "",
    condition?.designWindSpeed ?? condition?.windSpeed ?? "",
    condition?.designAirDensity ?? condition?.airDensity ?? "",
    condition?.windPressureNM2 ?? "",
    condition?.allowableStressNMm2 ?? "",
  ].join("|");

  const stableCondition = useMemo(
    () => ({
      designStandard: condition?.designStandard,
      designWindSpeed: condition?.designWindSpeed,
      windSpeed: condition?.windSpeed,
      designAirDensity: condition?.designAirDensity,
      airDensity: condition?.airDensity,
      windPressureNM2: condition?.windPressureNM2,
      allowableStressNMm2: condition?.allowableStressNMm2,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conditionKey],
  );

  // 1. blocks memo (termasuk Page 1 blocks, Page 2 dedicated schematic block, dan Section 3+ blocks)
  const blocks = useMemo(
    () =>
      createBlocks(
        results,
        resultsDo,
        poleConfig,
        officialReport,
        stableCondition,
        hasSchematicPage,
        overheadWires,
      ),
    [
      results,
      resultsDo,
      poleConfig,
      officialReport,
      stableCondition,
      hasSchematicPage,
      overheadWires,
    ],
  );

  // 2. ref untuk measurement
  const measureRef = useRef(null);

  // 3. hasil pagination terikat ke referensi `blocks` agar otomatis re-measure bila data BE / blocks berubah
  const [measured, setMeasured] = useState({ blocks: null, pages: null });
  const needsMeasure = measured.blocks !== blocks;

  // 4. HITUNG PAGINATION SEBELUM PAINT
  useLayoutEffect(() => {
    if (!needsMeasure || !measureRef.current) return;

    let cancelled = false;
    // Tunggu font siap agar pengukuran offsetHeight akurat
    document.fonts.ready.then(() => {
      if (cancelled || !measureRef.current) return;
      const paginatedPages = paginateA4LightingPole({
        blocks,
        measureRef,
      });
      setMeasured({ blocks, pages: paginatedPages });
    });

    return () => {
      cancelled = true;
    };
  }, [blocks, needsMeasure]);

  // 5. Render offscreen measurement container hanya saat perlu re-measure,
  // sambil tetap mempertahankan halaman sebelumnya agar tidak berkedip saat data BE masuk async
  return (
    <div className="old-lighting-pole-report">
      {needsMeasure && (
        <div
          ref={measureRef}
          className="measure-container page1-content old-lighting-pole-report"
        >
          {blocks
            .filter((b) => !b.dedicatedPage)
            .map((b) => (
              <div key={b.id} data-id={b.id} className="measure-block">
                {b.node}
              </div>
            ))}
        </div>
      )}

      {measured.pages && (
        <LightingPoleReportContent
          cover={cover}
          pages={measured.pages}
          schematicSvg={schematicSvg}
          isSchematicEdited={isSchematicEdited}
          isSchematicGenerating={isSchematicGenerating}
          isSchematicSupported={isSchematicSupported}
          schematicUnsupportedReason={schematicUnsupportedReason}
          onEditSchematic={onEditSchematic}
          onRegenerateSchematic={onRegenerateSchematic}
          onEditCoverField={onEditCoverField}
        />
      )}
    </div>
  );
}
