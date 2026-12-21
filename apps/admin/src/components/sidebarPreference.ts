import {useCallback, useSyncExternalStore} from "react";

/** Where the admin's choice of a narrow icon rail or a wide menu with names is kept, so it survives a reload. */
export const SIDEBAR_STORAGE_KEY = "admin:sidebar-expanded";

const listeners = new Set<() => void>();
// The choice for this visit, for when storage is blocked (private windows, strict settings): it then starts narrow
// each time, but the button still works.
let memory = false;

function read(): boolean {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === null ? memory : saved === "1";
  } catch {
    return memory;
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  // The same choice made in another tab.
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(expanded: boolean): void {
  memory = expanded;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, expanded ? "1" : "0");
  } catch {
    // Not saved; the visit still follows `memory`.
  }
  listeners.forEach((notify) => notify());
}

/**
 * Whether the side menu is open (icons with their names) or narrow (icons only, the default). The server and the first
 * paint on the client both say narrow, so the page matches what the server drew; a saved "open" then applies.
 */
export function useSidebarExpanded(): [boolean, (expanded: boolean) => void] {
  const expanded = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((value: boolean) => write(value), []);
  return [expanded, set];
}
