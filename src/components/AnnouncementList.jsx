// Class announcements, newest first; shared by the teacher, student and parent pages.
function AnnouncementList({ announcements, showClass = false, onDelete }) {
  if (!announcements.length) {
    return <p className="management-empty">No announcements yet.</p>;
  }

  const sorted = [...announcements].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  return (
    <ul className="announcement-list">
      {sorted.map((announcement) => (
        <li className="announcement-item" key={announcement.id}>
          <div className="announcement-heading">
            <h3>{announcement.title}</h3>
            {announcement.priority === "HIGH" && <span className="announcement-badge">Important</span>}
          </div>
          <p>{announcement.message}</p>
          <small>
            {[
              showClass && announcement.schoolClass?.className,
              announcement.createdAt && new Date(announcement.createdAt).toLocaleString(),
            ].filter(Boolean).join(" · ")}
          </small>
          {onDelete && (
            <button className="management-text-button" onClick={() => onDelete(announcement)} type="button">
              Delete
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default AnnouncementList;
