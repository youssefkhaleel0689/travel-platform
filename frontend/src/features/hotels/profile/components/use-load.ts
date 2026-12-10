"use client";

// Loads data for a Client Component and reports loading, signed out, error or loaded. The
// moderator's hotel can be DEACTIVATED, and then only their cookie makes the backend return
// it, so the data is always read in the browser.

import { useCallback, useEffect, useRef, useState } from "react";
import { errorCodeOf, isSignInError, type HotelProfileErrorCode } from "../lib/errors";

export type LoadState<T> =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: HotelProfileErrorCode }
  | { kind: "loaded"; data: T };

/**
 * Runs `load` when the component mounts and again whenever `key` changes. `setData`
 * replaces the loaded value after a save (the backend's answer), `reload` asks again.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let active = true;
    loadRef
      .current()
      .then((data) => {
        if (active) setState({ kind: "loaded", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error)
            ? { kind: "signedOut" }
            : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const setData = useCallback((data: T) => setState({ kind: "loaded", data }), []);
  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return { state, setData, reload };
}
