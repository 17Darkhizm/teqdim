import { useEffect, useState } from "react";
import { thisTabId } from "./refine";
import { Draft, DRAFT_KEY } from "./storage";

export function useDraft(draft: Draft, hold = false) {
  const [status, setStatus] = useState<"saving" | "saved" | "error">("saving");
  const serialized = JSON.stringify({
    ...draft,
    project: { ...draft.project, updatedAt: "" },
  });
  useEffect(() => {
    if (hold) return;
    setStatus("saving");
    function flush() {
      try {
        const value = JSON.parse(serialized) as Draft & { writer?: string };
        value.project.updatedAt = new Date().toISOString();
        value.writer = thisTabId();
        localStorage.setItem(DRAFT_KEY, JSON.stringify(value));
        setStatus("saved");
        return true;
      } catch {
        setStatus("error");
        return false;
      }
    }
    const timer = setTimeout(flush, 650);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!flush()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [serialized, hold]);
  return status;
}
