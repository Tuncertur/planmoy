import { useSyncExternalStore } from "react";
import { aiKnownOff, subscribeAi } from "./aiAvailability";

/** Sunucu bu oturumda yapay zekâyı kapalı bildirdiyse true. */
export function useAiKnownOff(): boolean {
  return useSyncExternalStore(subscribeAi, aiKnownOff, aiKnownOff);
}
