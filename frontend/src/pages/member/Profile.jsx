import { useEffect, useState } from "react";
import { apiRequest, updateStoredUser } from "../../services/api";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await apiRequest("/api/auth/profile");
        setProfile(res.data);
        setName(res.data.name || "");
        setMobile(res.data.mobile || "");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!/^[0-9]{10}$/.test(mobile.trim())) {
      setError("Mobile number must be exactly 10 digits.");
      return;
    }
    if (newPassword && !currentPassword) {
      setError("Please enter your current password to change your password.");
      return;
    }

    setSaving(true);
    try {
      const body = { name: name.trim(), mobile: mobile.trim() };
      if (newPassword) {
        body.currentPassword = currentPassword;
        body.newPassword = newPassword;
      }

      const res = await apiRequest("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify(body),
      });

      setProfile(res.data);
      updateStoredUser(res.data);
      setCurrentPassword("");
      setNewPassword("");
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading message="Loading profile..." />;

  return (
    <div style={{ maxWidth: "560px" }}>
      <div className="page-header">
        <div>
          <h1>My Profile</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            View and update your account details.
          </p>
        </div>
      </div>

      <div className="card">
        <ErrorMessage message={error} />
        {success ? <div className="alert alert-success">{success}</div> : null}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input type="email" className="form-control" value={profile?.email || ""} disabled />
          </div>

          <div className="form-group">
            <label className="form-label">Role</label>
            <input type="text" className="form-control" value={profile?.role || ""} disabled />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-name">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              className="form-control"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-mobile">
              Mobile Number
            </label>
            <input
              id="profile-mobile"
              type="tel"
              className="form-control"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              maxLength={10}
              required
            />
          </div>

          <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "18px 0" }} />

          <h3 style={{ marginBottom: "10px" }}>Change Password (Optional)</h3>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-current-pass">
              Current Password
            </label>
            <input
              id="profile-current-pass"
              type="password"
              className="form-control"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Required only if setting a new password"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-new-pass">
              New Password
            </label>
            <input
              id="profile-new-pass"
              type="password"
              className="form-control"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
