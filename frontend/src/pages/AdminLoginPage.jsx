import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { adminLogin, isAdminTokenValid } from "../api/client";

export default function AdminLoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const expired = searchParams.get("expired") === "true";

  // Prevent search engines from indexing this admin-only page
  useEffect(() => {
    let metaRobots = document.querySelector('meta[name="robots"]');
    const created = !metaRobots;
    const previousContent = metaRobots ? metaRobots.getAttribute("content") : null;
    if (!metaRobots) {
      metaRobots = document.createElement("meta");
      metaRobots.setAttribute("name", "robots");
      document.head.appendChild(metaRobots);
    }
    metaRobots.setAttribute("content", "noindex, nofollow");
    return () => {
      if (created) {
        metaRobots.remove();
      } else if (previousContent !== null) {
        metaRobots.setAttribute("content", previousContent);
      } else {
        metaRobots.removeAttribute("content");
      }
    };
  }, []);

  useEffect(() => {
    // If already logged in with a valid (unexpired) token, redirect straight to dashboard
    const token = sessionStorage.getItem("admin_token");
    if (isAdminTokenValid(token)) {
      navigate("/admin/dashboard", { replace: true });
    } else if (token) {
      sessionStorage.removeItem("admin_token");
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    try {
      const data = await adminLogin(username.trim(), password);
      if (data.access_token) {
        sessionStorage.setItem("admin_token", data.access_token);
        navigate("/admin/dashboard", { replace: true });
      } else {
        setError("Invalid response from server.");
      }
    } catch (err) {
      if (err.response?.status === 429) {
        setError("Too many failed attempts. Please try again after 15 minutes.");
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Login failed. Please check your credentials and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-wrapper">
      <div className="admin-login-card">
        <div className="admin-login-header">
          <div className="admin-icon-shield">🛡️</div>
          <h2>Admin Moderation Portal</h2>
          <p>SR University Campus Lost &amp; Found</p>
        </div>

        {expired && (
          <div className="admin-alert admin-alert-info">
            ⚠️ Session expired. Please log in again.
          </div>
        )}

        {error && (
          <div className="admin-alert admin-alert-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="admin-login-form">
          <div className="form-group">
            <label htmlFor="admin-username">Username</label>
            <input
              id="admin-username"
              type="text"
              className="form-control"
              placeholder="Enter admin username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              className="form-control"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={loading}
            style={{ marginTop: 12 }}
          >
            {loading ? "Authenticating..." : "Sign In to Admin Panel"}
          </button>
        </form>

        <div className="admin-login-footer">
          <span>🔒 Restricted Access · Staff &amp; Administrator Portal</span>
        </div>
      </div>
    </div>
  );
}
