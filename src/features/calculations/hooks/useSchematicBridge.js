import { useState, useEffect, useRef, useCallback } from "react";
import { validateSvg } from "../utils/schematicValidator";

export function normalizeSchematicUrl(urlStr) {
  if (!urlStr) return "http://127.0.0.1:8080/schematic_v2.html";
  try {
    const u = new URL(urlStr, window.location.href);
    if (!u.pathname || u.pathname === "/" || u.pathname.endsWith("/index.html")) {
      u.pathname = "/schematic_v2.html";
    }
    return u.toString();
  } catch {
    return urlStr;
  }
}

export const DEFAULT_SCHEMATIC_URL = normalizeSchematicUrl(
  import.meta.env.VITE_SCHEMATIC_URL || "http://127.0.0.1:8080/schematic_v2.html"
);

/**
 * useSchematicBridge
 * React hook to manage postMessage communication with Amir's vanilla JS Schematic application.
 */
export function useSchematicBridge({
  iframeRef,
  schematicUrl = DEFAULT_SCHEMATIC_URL,
  projectType,
  onApplied,
  onCancel,
  onError,
}) {
  const [isReady, setIsReady] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  // Schematic state loaded from sessionStorage or initialized
  const [schematicData, setSchematicData] = useState(() => {
    if (!projectType) return { generatedSvg: "", editedSvg: null, isStale: false, standardId: null };
    try {
      const saved = sessionStorage.getItem(`${projectType}_schematic_data`);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      void e;
    }
    return { generatedSvg: "", editedSvg: null, isStale: false, standardId: null };
  });

  const lastRequestIdRef = useRef("");
  const pendingStandardIdRef = useRef(null);
  const preserveManualEditRef = useRef(false);
  const generatingTimeoutRef = useRef(null);
  const onAppliedRef = useRef(onApplied);
  const onCancelRef = useRef(onCancel);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onAppliedRef.current = onApplied;
    onCancelRef.current = onCancel;
    onErrorRef.current = onError;
  }, [onApplied, onCancel, onError]);

  useEffect(() => {
    return () => {
      if (generatingTimeoutRef.current) {
        clearTimeout(generatingTimeoutRef.current);
        generatingTimeoutRef.current = null;
      }
    };
  }, []);
  const targetOrigin = (() => {
    try {
      return new URL(schematicUrl, window.location.href).origin;
    } catch {
      return "*";
    }
  })();

  // Synchronize state changes to sessionStorage
  const updateData = useCallback(
    (updater) => {
      setSchematicData((prev) => {
        const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        if (projectType) {
          sessionStorage.setItem(`${projectType}_schematic_data`, JSON.stringify(next));
        }
        return next;
      });
    },
    [projectType]
  );

  // Send message safely to the schematic iframe
  const postToSchematic = useCallback(
    (message) => {
      if (!iframeRef?.current?.contentWindow) {
        return false;
      }
      try {
        iframeRef.current.contentWindow.postMessage(message, targetOrigin);
        return true;
      } catch (err) {
        console.error("[SchematicBridge] postMessage error:", err);
        return false;
      }
    },
    [iframeRef, targetOrigin]
  );

  // Command: SET_PARAMETERS
  const sendParameters = useCallback(
    (
      payload,
      {
        standardId = null,
        replaceManualEdit = false,
        preserveManualEdit = false,
        silent = false,
      } = {},
    ) => {
      const reqId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `gen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      lastRequestIdRef.current = reqId;
      pendingStandardIdRef.current = standardId;
      preserveManualEditRef.current = Boolean(preserveManualEdit);
      if (!silent) {
        setIsGenerating(true);
      }
      setError(null);

      if (generatingTimeoutRef.current) clearTimeout(generatingTimeoutRef.current);
      generatingTimeoutRef.current = setTimeout(() => {
        setIsGenerating(false);
        if (!silent) {
          setError(
            "Schematic engine did not respond in time. Please check your connection or browser settings (e.g. Mixed Content / Enhanced Tracking Protection in Firefox).",
          );
        }
      }, 15000);

      postToSchematic({
        version: 1,
        type: "SET_PARAMETERS",
        requestId: reqId,
        payload: {
          ...payload,
          replaceManualEdit,
        },
      });

      if (!silent) {
        updateData((prev) => {
          const isDifferentSpec = Boolean(
            standardId && prev.standardId && prev.standardId !== standardId,
          );
          return {
            ...prev,
            isBlocked: false,
            blockedMessage: null,
            // Clear stale SVG on new calculation / changed spec so an old schematic
            // can never masquerade as the new result if generation fails or times out.
            ...(replaceManualEdit || isDifferentSpec
              ? { generatedSvg: "", editedSvg: null }
              : {}),
          };
        });
      }
      return reqId;
    },
    [postToSchematic, updateData]
  );

  // Command: OPEN_EDITOR
  const openEditor = useCallback(() => {
    const reqId = `edit-${Date.now()}`;
    postToSchematic({
      version: 1,
      type: "OPEN_EDITOR",
      requestId: reqId,
      payload: {},
    });
  }, [postToSchematic]);

  // Command: OPEN_PROJECT
  const openProject = useCallback(
    (project) => {
      const reqId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      lastRequestIdRef.current = reqId;
      setIsGenerating(true);
      setError(null);

      if (generatingTimeoutRef.current) clearTimeout(generatingTimeoutRef.current);
      generatingTimeoutRef.current = setTimeout(() => {
        setIsGenerating(false);
        setError(
          "Schematic engine did not respond in time. Please check your connection or browser settings (e.g. Mixed Content / Enhanced Tracking Protection in Firefox).",
        );
      }, 15000);

      postToSchematic({
        version: 1,
        type: "OPEN_PROJECT",
        requestId: reqId,
        payload: { project },
      });
    },
    [postToSchematic]
  );

  // Listen for incoming messages from iframe
  useEffect(() => {
    const handleMessage = (event) => {
      if (targetOrigin !== "*" && event.origin !== targetOrigin) return;

      if (iframeRef?.current && event.source !== iframeRef.current.contentWindow) {
        return;
      }

      // Check for cancel / close signals from iframe
      const rawData = event.data;
      const rawType = typeof rawData === "string" ? rawData : rawData?.type;
      const rawAction = rawData?.action || rawData?.payload?.action;
      const isCancel =
        rawType === "SCHEMATIC_EDITOR_CANCELLED" ||
        rawType === "SCHEMATIC_CANCEL" ||
        rawType === "SCHEMATIC_CANCELLED" ||
        rawType === "SCHEMATIC_CANCELED" ||
        rawType === "SCHEMATIC_CLOSE" ||
        rawType === "CLOSE_EDITOR" ||
        rawType === "CANCEL_EDITOR" ||
        rawType === "EDITOR_CANCEL" ||
        rawType === "EDITOR_CANCELLED" ||
        rawType === "EDITOR_CLOSED" ||
        rawType === "CANCEL" ||
        rawType === "CLOSE" ||
        rawAction === "cancel" ||
        rawAction === "close" ||
        (typeof rawType === "string" &&
          (rawType.toLowerCase().includes("cancel") || rawType.toLowerCase().includes("close")));

      if (isCancel) {
        if (onCancelRef.current) onCancelRef.current();
        return;
      }

      const { version, type, requestId, payload } = event.data || {};
      if (version !== 1) return;

      if (
        type === "SCHEMATIC_GENERATED" ||
        type === "SCHEMATIC_ERROR" ||
        type === "SCHEMATIC_APPLIED" ||
        type?.includes("CANCEL") ||
        type?.includes("CLOSE")
      ) {
        if (generatingTimeoutRef.current) {
          clearTimeout(generatingTimeoutRef.current);
          generatingTimeoutRef.current = null;
        }
      }

      switch (type) {
        case "SCHEMATIC_EDITOR_CANCELLED":
        case "SCHEMATIC_PROJECT_CANCELLED":
        case "SCHEMATIC_CANCEL":
        case "SCHEMATIC_CANCELLED":
        case "SCHEMATIC_CANCELED":
        case "SCHEMATIC_CLOSE":
        case "CLOSE_EDITOR":
        case "CANCEL_EDITOR":
        case "EDITOR_CANCEL":
        case "EDITOR_CANCELLED":
        case "EDITOR_CLOSED": {
          setIsGenerating(false);
          if (onCancelRef.current) onCancelRef.current();
          break;
        }
        case "SCHEMATIC_READY":
        case "SCHEMATIC_SNAPSHOT": {
          setIsReady(true);
          break;
        }

        case "SCHEMATIC_GENERATED": {
          setIsGenerating(false);
          if (requestId && lastRequestIdRef.current && requestId !== lastRequestIdRef.current) {
            return;
          }

          try {
            const rawSvg = payload?.svg || "";
            const cleanSvg = rawSvg ? validateSvg(rawSvg) : "";
            const isBlocked = Boolean(payload?.blocked);
            const isStale = Boolean(payload?.isStale);

            updateData((prev) => ({
              ...prev,
              ...(pendingStandardIdRef.current && cleanSvg
                ? { standardId: pendingStandardIdRef.current }
                : {}),
              generatedSvg: cleanSvg || prev.generatedSvg,
              isStale,
              isBlocked,
              blockedMessage: payload?.message || null,
              ...(cleanSvg && !isBlocked && !preserveManualEditRef.current
                ? { editedSvg: null }
                : {}),
            }));
          } catch (err) {
            console.error("[SchematicBridge] Generated SVG validation error:", err);
            setError(err.message);
            if (onErrorRef.current) onErrorRef.current(err.message);
          }
          break;
        }

        case "SCHEMATIC_APPLIED": {
          try {
            const rawSvg = payload?.svg || "";
            const cleanSvg = validateSvg(rawSvg);

            updateData((prev) => ({
              ...prev,
              editedSvg: cleanSvg,
              isStale: false,
              isBlocked: false,
              blockedMessage: null,
            }));

            if (onAppliedRef.current) onAppliedRef.current(cleanSvg);
          } catch (err) {
            console.error("[SchematicBridge] Applied SVG validation error:", err);
            setError(err.message);
            if (onErrorRef.current) onErrorRef.current(err.message);
          }
          break;
        }

        case "SCHEMATIC_ERROR": {
          setIsGenerating(false);
          const msg = payload?.message || "Terjadi kesalahan pada schematic.";
          console.error("[SchematicBridge] Engine error:", msg);
          setError(msg);
          if (onErrorRef.current) onErrorRef.current(msg);
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [iframeRef, targetOrigin, updateData]);

  // Handshake recovery: if the iframe emitted SCHEMATIC_READY before this listener
  // attached (common in Firefox), actively probe with GET_SNAPSHOT until ready.
  useEffect(() => {
    if (isReady) return;
    let attempts = 0;
    const ping = () => {
      attempts += 1;
      postToSchematic({
        version: 1,
        type: "GET_SNAPSHOT",
        requestId: `handshake-${Date.now()}`,
        payload: {},
      });
      if (attempts >= 20) {
        clearInterval(intervalId);
      }
    };
    const initialTimer = setTimeout(ping, 250);
    const intervalId = setInterval(ping, 600);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
    };
  }, [isReady, postToSchematic]);

  // Command: REGENERATE / RESET TO ORIGINAL
  const resetToDefault = useCallback(
    (payload, { standardId = null } = {}) => {
      updateData((prev) => ({
        ...prev,
        editedSvg: null,
      }));
      if (payload) {
        // Pass 1: immediate reset and regenerate
        sendParameters(payload, {
          standardId,
          replaceManualEdit: true,
        });

        // Pass 2: automatic second cycle behind the scenes to guarantee layout stabilization
        setTimeout(() => {
          sendParameters(payload, {
            standardId,
            replaceManualEdit: true,
          });
        }, 120);
      }
    },
    [sendParameters, updateData]
  );

  const finalSvg = schematicData.editedSvg ?? schematicData.generatedSvg;

  return {
    isReady,
    setIsReady,
    isGenerating,
    error,
    schematicData,
    finalSvg,
    isBlocked: Boolean(schematicData?.isBlocked),
    blockedMessage: schematicData?.blockedMessage || null,
    sendParameters,
    resetToDefault,
    openEditor,
    openProject,
    updateData,
  };
}
