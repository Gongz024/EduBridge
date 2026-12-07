import { useEffect, useRef, useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { classesApi, enrollmentRequestsApi } from "../api";
import { getFullName } from "../utils/user";
import "./JoinClassDialog.css";

function classMeta(schoolClass) {
  return [schoolClass.gradeLevel, schoolClass.schoolYear].filter(Boolean).join(" · ");
}

/**
 * The student's "Join a class" menu: every class with its teacher, then one class's details
 * and a button that sends the teacher an enrollment request.
 */
function JoinClassDialog({ open, onClose, enrolledClassIds, requests, onRequested }) {
  const dialogRef = useRef(null);
  const [classes, setClasses] = useState(null);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    classesApi.catalog()
      .then((result) => {
        if (!cancelled) setClasses(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load classes.");
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // requests arrive newest first, so the first match is the latest answer for that class
  function statusOf(schoolClass) {
    if (enrolledClassIds.has(schoolClass.id)) return "ENROLLED";
    return requests.find((request) => request.schoolClass?.id === schoolClass.id)?.status || null;
  }

  async function requestToJoin(schoolClass) {
    setSending(true);
    setError("");
    try {
      await enrollmentRequestsApi.create(schoolClass.id);
      await onRequested();
    } catch (requestError) {
      setError(requestError.message || "Unable to send your request.");
    } finally {
      setSending(false);
    }
  }

  function close() {
    setSelected(null);
    setError("");
    setQuery("");
    onClose();
  }

  const search = query.trim().toLowerCase();
  const visible = (classes || []).filter((schoolClass) => !search
    || [schoolClass.className, getFullName(schoolClass.teacher), classMeta(schoolClass)].join(" ").toLowerCase().includes(search));
  const selectedStatus = selected && statusOf(selected);

  return (
    <dialog aria-labelledby="join-class-title" className="join-class-dialog" onCancel={close} ref={dialogRef}>
      <header className="join-class-header">
        {selected && (
          <button aria-label="Back to all classes" className="icon-button" onClick={() => setSelected(null)} type="button">
            <ArrowLeft size={18} />
          </button>
        )}
        <h2 id="join-class-title">{selected ? selected.className : "Join a class"}</h2>
        <button aria-label="Close" className="icon-button" onClick={close} type="button">
          <X size={18} />
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}

      {selected ? (
        <div className="join-class-detail">
          <dl>
            <div><dt>Teacher</dt><dd>{getFullName(selected.teacher) || "—"}</dd></div>
            <div><dt>Teacher email</dt><dd>{selected.teacher?.email || "—"}</dd></div>
            <div><dt>Grade level</dt><dd>{selected.gradeLevel || "—"}</dd></div>
            <div><dt>School year</dt><dd>{selected.schoolYear || "—"}</dd></div>
          </dl>
          {selectedStatus === "ENROLLED" ? (
            <p className="join-class-note">You are already enrolled in this class.</p>
          ) : selectedStatus === "PENDING" ? (
            <p className="join-class-note">Request sent. {getFullName(selected.teacher) || "The teacher"} will accept or decline it.</p>
          ) : (
            <>
              {selectedStatus === "REJECTED" && (
                <p className="join-class-note">Your last request was declined. You can ask again.</p>
              )}
              <button className="management-button" disabled={sending} onClick={() => requestToJoin(selected)} type="button">
                {sending ? "Sending…" : "Request to enroll"}
              </button>
            </>
          )}
        </div>
      ) : classes == null ? (
        !error && <p role="status">Loading classes…</p>
      ) : (
        <>
          <input
            aria-label="Search classes or teachers"
            className="join-class-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search classes or teachers"
            type="search"
            value={query}
          />
          {visible.length === 0 ? (
            <p className="management-empty">No classes found.</p>
          ) : (
            <ul className="join-class-list">
              {visible.map((schoolClass) => {
                const status = statusOf(schoolClass);
                return (
                  <li key={schoolClass.id}>
                    <button onClick={() => setSelected(schoolClass)} type="button">
                      <span>
                        <strong>{schoolClass.className}</strong>
                        <span>{getFullName(schoolClass.teacher) || "Teacher"}{classMeta(schoolClass) && ` · ${classMeta(schoolClass)}`}</span>
                      </span>
                      {status && status !== "REJECTED" && (
                        <span className={`join-class-status status-${status.toLowerCase()}`}>
                          {status === "ENROLLED" ? "Enrolled" : "Requested"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </dialog>
  );
}

export default JoinClassDialog;
