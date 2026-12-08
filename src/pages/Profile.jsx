import { useState } from "react";
import { LogOut } from "lucide-react";
import { usersApi } from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName, getInitials, getRoleLabel } from "../utils/user";
import "./ClassManagement.css";
import "./Profile.css";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formFrom(user) {
  return {
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    phoneNumber: user.phoneNumber || "",
    preferredLanguage: user.preferredLanguage || "",
  };
}

// Same as the Android app's Profile screen: account card, details, edit form and log out.
function Profile() {
  const { user, logout, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => formFrom(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError("First and last name are required.");
      return;
    }

    setSaving(true);
    try {
      const saved = await usersApi.update(user.id, {
        ...user,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phoneNumber: form.phoneNumber.trim() || null,
        preferredLanguage: form.preferredLanguage.trim() || null,
      });
      updateUser(saved);
      setEditing(false);
      setSuccess("Profile updated.");
    } catch (requestError) {
      setError(requestError.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="management-page profile-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h1>Profile</h1>
          <p className="page-description">Your EduBridge account details.</p>
        </div>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      <div className="management-card profile-identity">
        <div className="topbar-avatar profile-avatar" aria-hidden="true">{getInitials(user)}</div>
        <div>
          <h2>{getFullName(user)}</h2>
          <p>{user.email}</p>
          <span className="profile-role">{getRoleLabel(user)}</span>
        </div>
      </div>

      <div className="management-card">
        {editing ? (
          <form className="management-form profile-form" onSubmit={saveProfile}>
            <h2>Edit profile</h2>
            <label>
              First name
              <input autoComplete="given-name" maxLength={255} name="firstName" onChange={updateField} required value={form.firstName} />
            </label>
            <label>
              Last name
              <input autoComplete="family-name" maxLength={255} name="lastName" onChange={updateField} required value={form.lastName} />
            </label>
            <label>
              Phone number
              <input autoComplete="tel" maxLength={255} name="phoneNumber" onChange={updateField} type="tel" value={form.phoneNumber} />
            </label>
            <label>
              Preferred language
              <input maxLength={255} name="preferredLanguage" onChange={updateField} placeholder="e.g. English, Filipino" value={form.preferredLanguage} />
            </label>
            <div className="profile-actions">
              <button className="management-button" disabled={saving} type="submit">
                {saving ? "Saving…" : "Save changes"}
              </button>
              <button
                className="management-button management-button-secondary"
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <h2>Details</h2>
            <dl className="profile-details">
              <div><dt>Phone number</dt><dd>{user.phoneNumber || "Not set"}</dd></div>
              <div><dt>Preferred language</dt><dd>{user.preferredLanguage || "Not set"}</dd></div>
              <div><dt>Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>
            </dl>
            <button
              className="management-button management-button-secondary"
              onClick={() => {
                setForm(formFrom(user));
                setSuccess("");
                setEditing(true);
              }}
              type="button"
            >
              Edit profile
            </button>
          </>
        )}
      </div>

      <button className="management-button management-button-secondary profile-logout" onClick={logout} type="button">
        <LogOut aria-hidden="true" size={16} />
        Log out
      </button>
    </section>
  );
}

export default Profile;
