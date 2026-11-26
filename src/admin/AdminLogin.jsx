import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LockKeyhole, Mail, Eye, EyeOff, ArrowRight } from "lucide-react";
import "./AdminLogin.css";

export default function AdminLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      if (data.success && data.user) {
        sessionStorage.setItem("adminUser", JSON.stringify(data.user));
     }

    navigate("/admin", { replace: true });

    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">

        <div className="admin-login-brand">
          <div className="admin-login-icon">
            <LockKeyhole size={28} />
          </div>

          <h1>BM Integrated</h1>
          <span>TECHNOLOGIES</span>
        </div>

        <div className="admin-login-heading">
          <p className="admin-login-label">ADMINISTRATOR PORTAL</p>
          <h2>Welcome back</h2>
          <p>Sign in to manage your business operations.</p>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="admin-form-group">
            <label htmlFor="admin-email">Email address</label>

            <div className="admin-input-wrapper">
              <Mail size={19} />

              <input
                id="admin-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password">Password</label>

            <div className="admin-input-wrapper">
              <LockKeyhole size={19} />

              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="admin-login-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign in"}

            {!loading && <ArrowRight size={19} />}
          </button>

        </form>

        <div className="admin-login-footer">
          <LockKeyhole size={14} />
          <span>Secure administrator access</span>
        </div>

      </div>

      <p className="admin-copyright">
        &copy; {new Date().getFullYear()} BM Integrated Technologies.
        All rights reserved.
      </p>
    </div>
  );
}