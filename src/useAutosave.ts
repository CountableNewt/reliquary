import { useEffect, useRef, useState } from "react";
import type { Entry } from "./storage";

type Status = "idle" | "pending" | "saving" | "saved" | "error";
const freshEntry = (): Entry => ({
  id: crypto.randomUUID(),
  title: "",
  body: "",
  createdAt: new Date().toISOString(),
});
const content = (entry: Entry) =>
  JSON.stringify([entry.title, entry.body, entry.entryDate ?? entry.createdAt]);

/** Serialize private writes while keeping typing responsive and the newest draft intact. */
export function useAutosave(
  save: ((entry: Entry) => Promise<Entry>) | undefined,
  onSaved: (entry: Entry) => void,
) {
  const [draft, setDraft] = useState(freshEntry);
  const current = useRef(draft);
  const acknowledged = useRef(content(draft));
  const persisted = useRef(false);
  const writer = useRef(save);
  const notify = useRef(onSaved);
  writer.current = save;
  notify.current = onSaved;
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<boolean> | undefined>(undefined);
  const dirty = () =>
    content(current.current) !== acknowledged.current &&
    (persisted.current ||
      Boolean(current.current.title.trim() || current.current.body.trim()));

  function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (inFlight.current) return inFlight.current;
    if (!dirty()) return Promise.resolve(true);
    if (!writer.current) return Promise.resolve(false);
    const operation = async () => {
      setStatus("saving");
      setError("");
      try {
        while (dirty()) {
          const snapshot = { ...current.current };
          const saved = await writer.current!(snapshot);
          // Adopt the canonical identity without replacing text typed in flight.
          persisted.current = true;
          current.current = { ...current.current, id: saved.id };
          setDraft(current.current);
          acknowledged.current = content(snapshot);
          notify.current(saved);
        }
        setStatus("saved");
        return true;
      } catch {
        setStatus("error");
        setError(
          "Your changes couldn’t be saved. Your writing is still here. Please retry before leaving.",
        );
        return false;
      }
    };
    const pending = operation();
    inFlight.current = pending;
    void pending.finally(() => {
      if (inFlight.current === pending) inFlight.current = undefined;
    });
    return pending;
  }
  function change(patch: Partial<Pick<Entry, "title" | "body" | "entryDate">>) {
    current.current = { ...current.current, ...patch };
    setDraft(current.current);
    clearTimeout(timer.current);
    if (dirty()) {
      setStatus(inFlight.current ? "saving" : "pending");
      timer.current = setTimeout(() => {
        void flush();
      }, 800);
    } else if (!inFlight.current)
      setStatus(persisted.current ? "saved" : "idle");
  }
  // Call only after flush succeeds, so no write can land in a different draft.
  function open(entry?: Entry) {
    clearTimeout(timer.current);
    current.current = entry ? { ...entry } : freshEntry();
    acknowledged.current = content(current.current);
    persisted.current = Boolean(entry);
    setDraft(current.current);
    setStatus(entry ? "saved" : "idle");
    setError("");
  }
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, []);
  return { draft, change, open, flush, status, error };
}
