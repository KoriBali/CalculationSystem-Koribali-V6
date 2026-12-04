// src/features/calculations/components/layout/ProjectToolsFlowHeader.jsx
/**
 * ============================================================================
 * PROJECT TOOLS FLOW HEADER (ProjectToolsFlowHeader)
 * ============================================================================
 * Komponen header navigasi untuk alur Project Tools:
 * Hanya menampilkan tombol hitam "< Back to project tools" (<ChevronLeft />).
 * Tab navigasi disembunyikan secara total sesuai instruksi pengguna.
 * Tinggi dan padding tombol diperbesar agar lebih proporsional dan mudah diklik.
 * ============================================================================
 */

import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { forgetProjectToolsPath } from "../../utils/requestsLastPath";

export function ProjectToolsFlowHeader() {
  return (
    <div className="mb-6 pb-4 border-b border-gray-200">
      {/* ── Back to Project Tools Button Only ── */}
      <div>
        <Link
          to="/project-tools"
          onClick={() => forgetProjectToolsPath()}
          className="h-10 px-3 sm:px-4 text-xs sm:text-sm bg-[#eef2f6] hover:bg-[#e2e8f0] text-[#0d3b66] ring-1 ring-inset ring-[#d0d7e2] hover:ring-[#b8c2d1] rounded shadow-sm transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer font-medium"
          title="Back to project tools"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to project tools</span>
        </Link>
      </div>
    </div>
  );
}
