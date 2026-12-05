import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getRoleHomePath } from "../utils/user";

const MIN_PASSWORD_LENGTH = 8;

const ROLES = [
  { value: "TEACHER", label: "Teacher" },
  { value: "PARENT", label: "Parent" },
  { value: "STUDENT", label: "Student" },
];

function Signup() {
  const { user, loading, signup } = useAuth();

  const [form, setForm] = useState({
    role: "TEACHER",
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) return null;

  if (user) {
    return <Navigate to={getRoleHomePath(user)} replace />;
  }

  const updateField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      await signup({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <div className="brand-mark">E</div>
          <div>
            <div className="brand-name">EduBridge</div>
            <div className="brand-role">Teachers, parents and students</div>
          </div>
        </div>

        <h1>Create your account</h1>
        <p className="page-description">
          Choose your role to set up an EduBridge account.
        </p>

        <fieldset className="role-picker">
          <legend>I am a</legend>
          {ROLES.map((role) => (
            <label key={role.value} className="role-option">
              <input
                type="radio"
                name="role"
                value={role.value}
                checked={form.role === role.value}
                onChange={updateField("role")}
              />
              {role.label}
            </label>
          ))}
        </fieldset>

        <div className="form-row">
          <label className="form-field">
            <span>First name</span>
            <input
              type="text"
              value={form.firstName}
              onChange={updateField("firstName")}
              autoComplete="given-name"
              required
            />
          </label>

          <label className="form-field">
            <span>Last name</span>
            <input
              type="text"
              value={form.lastName}
              onChange={updateField("lastName")}
              autoComplete="family-name"
              required
            />
          </label>
        </div>

        <label className="form-field">
          <span>Email</span>
          <input
            type="email"
            value={form.email}
            onChange={updateField("email")}
            autoComplete="username"
            required
          />
        </label>

        <label className="form-field">
          <span>Password</span>
          <input
            type="password"
            value={form.password}
            onChange={updateField("password")}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
          />
        </label>

        <label className="form-field">
          <span>Confirm password</span>
          <input
            type="password"
            value={form.confirmPassword}
            onChange={updateField("confirmPassword")}
            autoComplete="new-password"
            required
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="primary-button" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}

export default Signup;
