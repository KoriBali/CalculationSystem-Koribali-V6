import { useState, useEffect } from "react";
import { FileWarning, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";

export function DraftActionModal({
  open,
  onClose,
  onSave,
  onDiscard,
  loading = false,
}) {
  const [internalLoading, setInternalLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setInternalLoading(false);
    }
  }, [open]);

  if (!open) return null;

  const isLoading = loading || internalLoading;

  const handleSaveClick = async () => {
    if (isLoading) return;
    try {
      setInternalLoading(true);
      await onSave?.();
    } catch (err) {
      console.warn("[DraftActionModal] Save error:", err);
      setInternalLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
      {/* Modal card */}
      <div className="relative w-full max-w-xs sm:max-w-[500px] bg-white border border-gray-200 rounded-md shadow-xl p-4 sm:p-8">
        
        <div className="flex flex-col items-center text-center">
          {/* Warning icon */}
          <div className="mx-auto mb-3 flex items-center justify-center w-10 h-10 sm:w-16 sm:h-16 bg-amber-100 rounded-full">
            <FileWarning className="w-5 h-5 sm:w-8 sm:h-8 text-amber-500" />
          </div>

          {/* Title */}
          <h2 className="text-center font-bold text-sm sm:text-base text-gray-900 mb-1 sm:mb-2">
            Unsaved Changes
          </h2>

          {/* Description */}
          <p className="text-center text-gray-600 text-xs sm:text-sm mb-4 sm:mb-6 leading-relaxed">
            Do you want to save the changes you made to this calculation? <br className="hidden sm:block" />
            If you select <strong>"Don't Save"</strong>, your changes will be discarded.
          </p>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 w-full">
            {/* Don't Save */}
            <button
              type="button"
              onClick={onDiscard}
              disabled={isLoading}
              className="flex-1 py-2.5 sm:py-3 font-bold text-xs sm:text-sm bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100 hover:border-red-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Don't Save
            </button>

            {/* Cancel */}
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 py-2.5 sm:py-3 font-bold text-xs sm:text-sm bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Cancel
            </button>

            {/* Save */}
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={isLoading}
              className="flex-1 py-2.5 sm:py-3 font-bold text-xs sm:text-sm bg-[#0d3b66] text-white rounded hover:bg-[#154c80] transition-colors flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer shadow-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                  <span>Saving Draft...</span>
                </>
              ) : (
                <span>Save Draft</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
