import { useCallback, useEffect, useState } from "react";
import { parentStudentsApi } from "../api";
import { loadChildRecords } from "./parentMonitoring";

// Remembered for the browser tab, so switching between parent pages keeps the same child.
const SELECTED_CHILD_KEY = "edubridge.parent.selectedChild";

/** The signed-in parent's linked children and which one is selected. */
export function useLinkedChildren() {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildIdState] = useState(
    () => sessionStorage.getItem(SELECTED_CHILD_KEY) || "",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    parentStudentsApi.list()
      .then((links) => {
        if (cancelled) return;
        const validLinks = links.filter((link) => link.student?.id != null);
        setChildren(validLinks);
        setSelectedChildIdState((current) => (
          validLinks.some((link) => String(link.student.id) === current)
            ? current
            : String(validLinks[0]?.student?.id || "")
        ));
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load linked children.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (selectedChildId) sessionStorage.setItem(SELECTED_CHILD_KEY, selectedChildId);
  }, [selectedChildId]);

  const reload = useCallback(() => {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }, []);

  return {
    children,
    selectedChildId,
    setSelectedChildId: setSelectedChildIdState,
    selectedChild: children.find((link) => String(link.student?.id) === selectedChildId) || null,
    loading,
    error,
    reload,
  };
}

/** One child's attendance and grades; reloads when the child changes. */
export function useChildRecords(studentId) {
  const [result, setResult] = useState({ studentId: null, data: null, error: "" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadChildRecords(studentId)
      .then((data) => {
        if (!cancelled) setResult({ studentId, data, error: "" });
      })
      .catch((requestError) => {
        if (!cancelled) {
          setResult({ studentId, data: null, error: requestError.message || "Unable to load this child's records." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, reloadKey]);

  const current = result.studentId === studentId;
  return {
    records: current ? result.data : null,
    error: current ? result.error : "",
    loading: !current,
    reload: () => {
      setResult({ studentId: null, data: null, error: "" });
      setReloadKey((key) => key + 1);
    },
  };
}
