
import React, { useState } from "react";

const API = "http://127.0.0.1:8000";


function AtomLogo() {
  return (
    <svg
      className="sl-atom"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="SmartLab AI atom logo"
    >
      {/* Orbit 1 */}
      <g className="sl-orbit-ring sl-orbit-ring-one">
        <ellipse
          cx="50"
          cy="50"
          rx="42"
          ry="17"
          stroke="#2694ff"
          strokeWidth="2.2"
        />
        <circle cx="91" cy="50" r="4.8" fill="#00f5e9" />
      </g>

      {/* Orbit 2 */}
      <g className="sl-orbit-ring sl-orbit-ring-two">
        <ellipse
          cx="50"
          cy="50"
          rx="42"
          ry="17"
          transform="rotate(60 50 50)"
          stroke="#00dfff"
          strokeWidth="2.5"
        />
        <circle cx="50" cy="8" r="4.5" fill="#00f5e9" />
      </g>

      {/* Orbit 3 */}
      <g className="sl-orbit-ring sl-orbit-ring-three">
        <ellipse
          cx="50"
          cy="50"
          rx="42"
          ry="17"
          transform="rotate(120 50 50)"
          stroke="#168dff"
          strokeWidth="2.2"
        />
        <circle cx="50" cy="8" r="4.5" fill="#00cfff" />
      </g>

      {/* Stationary center */}
      <circle
        cx="50"
        cy="50"
        r="20"
        fill="#061b30"
        fillOpacity="0.6"
      />

      <text
        x="50"
        y="57"
        textAnchor="middle"
        fill="#f5f7fa"
        fontSize="22"
        fontWeight="800"
        fontFamily="Inter, Arial, sans-serif"
      >
        AI
      </text>
    </svg>
  );
}

function FeatureIcon({ type }) {
  if (type === "safe") {
    return (
      <svg viewBox="0 0 32 32" fill="none">
        <path d="M16 3 27 7v8c0 7-4.5 11-11 14C9.5 26 5 22 5 15V7l11-4Z"
          stroke="currentColor" strokeWidth="2" />
        <path d="m11 16 3.5 3.5L21 12"
          stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }

  if (type === "monitor") {
    return (
      <svg viewBox="0 0 32 32" fill="none">
        <path d="M4 27h25M7 23V16h5v7M14 23V11h5v12M21 23V6h5v17"
          stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" />
        <path d="m5 11 7-5 6 4 9-7"
          stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" fill="none">
      <path d="M16 5a5 5 0 0 0-9 3 5 5 0 0 0-2 9 5 5 0 0 0 4 8 5 5 0 0 0 7-3V5Z"
        stroke="currentColor" strokeWidth="2" />
      <path d="M16 5a5 5 0 0 1 9 3 5 5 0 0 1 2 9 5 5 0 0 1-4 8 5 5 0 0 1-7-3V5Z"
        stroke="currentColor" strokeWidth="2" />
      <path d="M11 11h3m-5 7h5m4-7h3m-2 7h4M16 8v16"
        stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function Login({ onLogin, onShowSignup }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [credentialsEnabled, setCredentialsEnabled] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to log in.");
      }

      onLogin(data);
    } catch (err) {
      setError(
        err.message || "Unable to connect to SmartLab AI."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="sl-login-page">
      <div className="sl-ambient sl-ambient-one" />
      <div className="sl-ambient sl-ambient-two" />
      <div className="sl-particles" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            style={{
              "--i": i,
              "--x": `${(i * 37 + 11) % 100}%`,
              "--y": `${(i * 29 + 7) % 100}%`,
            }}
          />
        ))}
      </div>

      <section className="sl-hero">
        <div className="sl-hero-brand">
          <div className="sl-hero-logo">
            <AtomLogo />
          </div>

          <div className="sl-hero-wordmark">
            <div className="sl-hero-title">
              SmartLab <span>AI</span>
            </div>
            <div className="sl-hero-subtitle">
              INTELLIGENT LAB MANAGEMENT
            </div>
          </div>
        </div>

        <div className="sl-hero-copy">
          <h2>
            Smarter Labs.
            <br />
            Better <span>Discoveries.</span>
          </h2>

          <p>
            AI-powered monitoring and management
            <br className="sl-desktop-break" />
            {" "}for safer, smarter, and more efficient
            <br className="sl-desktop-break" />
            {" "}laboratories.
          </p>
        </div>

        <div className="sl-features">
          <div className="sl-feature">
            <FeatureIcon type="safe" />
            <span>Safe<br />Environment</span>
          </div>

          <div className="sl-feature">
            <FeatureIcon type="monitor" />
            <span>Real-time<br />Monitoring</span>
          </div>

          <div className="sl-feature">
            <FeatureIcon type="ai" />
            <span>AI-Powered<br />Insights</span>
          </div>
        </div>
      </section>

      <section className="sl-login-panel">
        <div className="sl-panel-brand">
          <AtomLogo />
          <div>
            <div className="sl-panel-title">
              SmartLab <span>AI</span>
            </div>
            <div className="sl-panel-subtitle">
              INTELLIGENT LAB MANAGEMENT
            </div>
          </div>
        </div>

        <header className="sl-heading">
          <p className="sl-eyebrow">SECURE ACCESS</p>
          <h1>Welcome back</h1>
          <p>Log in to continue to SmartLab AI.</p>
        </header>

        <form className="sl-form" onSubmit={handleSubmit}>
          <div className="sl-field">
            <label htmlFor="login-username">Username</label>
            <div className="sl-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="7.5" r="4"
                  stroke="currentColor" strokeWidth="1.8" />
                <path d="M4 21v-2a8 8 0 0 1 16 0v2"
                  stroke="currentColor" strokeWidth="1.8" />
              </svg>
              <input
  id="login-username"
  name="username"
  type="text"
  value={username}
  onChange={(e) => setUsername(e.target.value)}
  placeholder="Enter your username"
  autoComplete="username"
  readOnly={!credentialsEnabled}
  onFocus={() => setCredentialsEnabled(true)}
  onMouseDown={() => setCredentialsEnabled(true)}
  required
/>
            </div>
          </div>

          <div className="sl-field">
            <label htmlFor="login-password">Password</label>
            <div className="sl-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2"
                  stroke="currentColor" strokeWidth="1.8" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3"
                  stroke="currentColor" strokeWidth="1.8" />
              </svg>
              <input
  id="login-password"
  name="password"
  type={showPassword ? "text" : "password"}
  value={password}
  onChange={(e) => setPassword(e.target.value)}
  placeholder="Enter your password"
  autoComplete="current-password"
  readOnly={!credentialsEnabled}
  onFocus={() => setCredentialsEnabled(true)}
  onMouseDown={() => setCredentialsEnabled(true)}
  required
/>
              <button
                className="sl-password-toggle"
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && (
            <div className="sl-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="sl-submit"
            disabled={loading}
          >
            <span>{loading ? "Logging In..." : "Log In"}</span>
            {!loading && <span className="sl-arrow">→</span>}
          </button>
        </form>

        <div className="sl-signup">
          <span>Don't have an account?</span>
          <button type="button" onClick={onShowSignup}>
            Sign Up
          </button>
        </div>

        <div className="sl-security">
          <div className="sl-security-icon">
            <FeatureIcon type="safe" />
          </div>
          <div>
            <strong>Secure authentication</strong>
            <span>
              Your password is securely hashed before being stored.
            </span>
          </div>
        </div>

        <footer className="sl-footer">
          <strong>SmartLab AI</strong>
          <span className="sl-footer-divider">|</span>
          <span>Laboratory Monitoring System</span>
        </footer>
      </section>
    </main>
  );
}

export default Login;