import React, { useState, useEffect, useRef } from "react";
import { Pencil, X } from "lucide-react";
import { DateInput } from "../../../../shared/components/DateInput";

const FIELD_CONFIG = {
  calculationNumber: {
    title: "Edit Report Number",
    label: "Report No.",
    placeholder: "e.g. B260027-001",
    helper: "Updates Cover No., footer code (_KOR), and page headers.",
    type: "text",
  },
  title1: {
    title: "Edit Cover Title 1",
    label: "Title 1",
    placeholder: "Enter title row 1",
    helper: "",
    type: "text",
  },
  title2: {
    title: "Edit Cover Title 2",
    label: "Title 2",
    placeholder: "e.g. 強度検討 or 【強度 N.G】",
    helper: "",
    type: "text",
  },
  title3: {
    title: "Edit Cover Title 3",
    label: "Title 3",
    placeholder: "Enter title row 3 (optional)",
    helper: "",
    type: "text",
  },
  date: {
    title: "Edit Report Date",
    label: "Date",
    placeholder: "yyyy-mm-dd",
    helper: "Displayed in Japanese date format on the cover page.",
    type: "date",
  },
};

export function CoverFieldEditModal({
  field = null,
  initialValue = "",
  onClose,
  onSave,
}) {
  const [value, setValue] = useState(initialValue ?? "");
  const inputRef = useRef(null);

  const config = field ? FIELD_CONFIG[field] : null;

  useEffect(() => {
    if (!field) return;
    setValue(initialValue ?? "");
    const timer = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select?.();
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [field, initialValue]);

  useEffect(() => {
    if (!field) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [field, onClose]);

  if (!field || !config) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave?.(field, typeof value === "string" ? value.trim() : value);
    onClose?.();
  };

  return (
    <div
      className="print:hidden fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-md bg-white border border-gray-300 rounded-lg shadow-xl overflow-visible">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pencil className="w-4 h-4 text-[#0d3b66]" />
            <h3 className="text-sm font-semibold text-gray-900">
              {config.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">
              {config.label}
            </label>

            {config.type === "date" ? (
              <DateInput
                value={value}
                onChange={(val) => setValue(val)}
                placeholder={config.placeholder}
                className="w-full px-3 py-2 rounded border border-gray-300 text-xs md:text-sm outline-none focus:border-gray-700 bg-white transition-colors"
              />
            ) : (
              <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={config.placeholder}
                className="w-full px-3 py-2 rounded border border-gray-300 text-xs md:text-sm outline-none focus:border-gray-700 bg-white transition-colors"
              />
            )}

            {config.helper && (
              <p className="mt-1.5 text-[11px] text-gray-500">
                {config.helper}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded text-xs md:text-sm font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded text-xs md:text-sm font-medium bg-[#0d3b66] hover:bg-[#0a2e50] text-white shadow-sm transition-colors cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

