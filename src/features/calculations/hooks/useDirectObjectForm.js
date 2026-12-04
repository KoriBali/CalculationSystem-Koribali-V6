import { useState, useEffect, useRef } from "react";
import { useProjectStorage } from "./useProjectStorage";
import * as Utils from "../utils";

// Manages direct object list state — add, remove, update, copy/paste
export function useDirectObjectForm(projectType) {
  const [directObjects, setDirectObjects] = useProjectStorage(
    projectType,
    "directObjects",
    [],
  );
  const [doErrors, setDoErrors] = useState({});
  const [doClipboard, setDoClipboard] = useState(null);
  const [doInputValue, setDoInputValue] = useState("");
  const [confirmReduceDo, setConfirmReduceDo] = useState(null);
  const [confirmDeleteDo, setConfirmDeleteDo] = useState(null);

  // Persists max DO ID to prevent conflicts after reload
  const doIdRef = useRef(1);
  useEffect(() => {
    const saved = sessionStorage.getItem(`${projectType}_directObjects`);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    const maxId = Math.max(0, ...parsed.map((d) => Number(d.idDo)));
    doIdRef.current = maxId + 1;
  }, [projectType]);

  // Adds DOs by quantity input — triggers reduce confirm if count decreases
  const addDoByInput = () => {
    Utils.syncDoByInput(
      doInputValue,
      directObjects,
      setDirectObjects,
      doIdRef,
      setConfirmReduceDo,
    );
    setDoInputValue("");
  };

  // Adds a single new DO by button click
  const addDo = () => Utils.addDo(directObjects, setDirectObjects, doIdRef);

  // Copies a DO to clipboard
  const copyDo = (directObject) => Utils.copyDo(directObject, setDoClipboard);

  // Pastes clipboard DO into a specific slot
  const pasteDo = (idDo) => {
    Utils.pasteDo(idDo, setDirectObjects, doClipboard);

    // Hanya clear error kalau nilai yang di-paste tidak kosong
    if (!doClipboard) return;

    setDoErrors((prev) => {
      if (!prev[idDo]) return prev;
      const updatedDoErrors = { ...prev[idDo] };
      Object.keys(doClipboard).forEach((key) => {
        const val = doClipboard[key];
        const isEmpty = val === "" || val === null || val === undefined;
        if (!isEmpty) delete updatedDoErrors[key];
      });
      return { ...prev, [idDo]: updatedDoErrors };
    });
  };

  // Removes a DO by ID
  const removeDo = (idDo) =>
    Utils.removeDo(idDo, directObjects, setDirectObjects);

  // Updates a specific DO's fields and clears related errors
  const updateDo = (idDo, updates) => {
    Utils.updateDo(idDo, updates, setDirectObjects, directObjects);

    // Clear error untuk field yang baru diubah, berdasarkan DO id
    setDoErrors((prev) => {
      const next = { ...prev };
      let changed = false;
      if (next[idDo]) {
        const updatedDoErrors = { ...next[idDo] };
        Object.keys(updates).forEach((key) => {
          if (key in updatedDoErrors) {
            delete updatedDoErrors[key];
            changed = true;
          }
        });
        next[idDo] = updatedDoErrors;
      }
      if ("name" in updates) {
        Object.keys(next).forEach((k) => {
          if (
            typeof next[k]?.name === "string" &&
            next[k].name.toLowerCase().includes("unique")
          ) {
            const copy = { ...next[k] };
            delete copy.name;
            next[k] = copy;
            changed = true;
          }
        });
      }
      return changed ? next : prev;
    });
  };
  // Resets a specific DO's fields to empty and clears its errors
  const resetDo = (idDo) => {
    Utils.resetCurrentDo(setDirectObjects, directObjects, idDo);

    setDoErrors((prev) => {
      const clearedErrors = { ...prev };
      delete clearedErrors[idDo];
      return clearedErrors;
    });
  };

  // Confirms reduce — slices DO list to target count
  const confirmReduce = () => {
    setDirectObjects((prev) => prev.slice(0, confirmReduceDo.to));
    setConfirmReduceDo(null);
  };

  // Cancels reduce — restores input value to current DO count
  const cancelReduce = () => {
    setDoInputValue(directObjects.length.toString());
    setConfirmReduceDo(null);
  };

  return {
    directObjects,
    doErrors,
    doClipboard,
    doInputValue,
    confirmReduceDo,
    confirmDeleteDo,

    setDirectObjects,
    setDoErrors,
    setDoInputValue,
    setConfirmDeleteDo,

    addDoByInput,
    addDo,
    copyDo,
    pasteDo,
    removeDo,
    updateDo,
    resetDo,
    confirmReduce,
    cancelReduce,
  };
}
