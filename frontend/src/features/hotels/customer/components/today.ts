// Today's date as the backend counts days: the UTC calendar day ("YYYY-MM-DD"). Read only in the
// browser (null in server HTML), so prerendered HTML never depends on the clock. Used to decide
// which actions to offer (cancel, review); the backend checks the same rule again (GEN-13).

import { useSyncExternalStore } from "react";

function subscribeNothing() {
  return () => {};
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Today in UTC in the browser; null while rendering on the server. */
export function useTodayUtc(): string | null {
  return useSyncExternalStore(subscribeNothing, todayUtc, () => null);
}
