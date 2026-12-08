import { getFullName } from "../utils/user";

/**
 * Loading / error / "no children" states and the child dropdown, shared by the parent pages.
 * Renders children(selectedChild) once a child is selected.
 */
function ChildPicker({ linked, onChange, children }) {
  const { children: links, selectedChildId, setSelectedChildId, selectedChild, loading, error, reload } = linked;

  if (loading) {
    return <div className="management-card" role="status">Loading linked children…</div>;
  }
  if (error && links.length === 0) {
    return (
      <div className="management-card">
        <p className="management-error" role="alert">{error}</p>
        <button className="management-button management-button-secondary" onClick={reload} type="button">
          Try again
        </button>
      </div>
    );
  }
  if (links.length === 0) {
    return (
      <div className="management-card management-empty">
        <h2>No linked children</h2>
        <p>Ask a teacher to associate your account with the student to view their learning.</p>
      </div>
    );
  }

  return (
    <>
      <div className="parent-child-selector">
        <label htmlFor="parent-child-select">Select child to monitor</label>
        <select
          id="parent-child-select"
          onChange={(event) => {
            setSelectedChildId(event.target.value);
            onChange?.(event.target.value);
          }}
          value={selectedChildId}
        >
          {links.map((link) => (
            <option key={link.id} value={link.student.id}>
              {getFullName(link.student) || link.student.email || "Student"}
            </option>
          ))}
        </select>
      </div>
      {selectedChild && children(selectedChild)}
    </>
  );
}

export default ChildPicker;
