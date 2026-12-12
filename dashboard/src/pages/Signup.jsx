import React, { useState } from "react";

const API = "http://127.0.0.1:8000";


function Signup({ onSignupSuccess, onShowLogin }) {

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [loading, setLoading] = useState(false);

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


  async function handleSubmit(event) {

    event.preventDefault();

    setError("");
    setSuccess("");


    if (password !== confirmPassword) {

      setError(
        "Passwords do not match."
      );

      return;
    }


    if (password.length < 6) {

      setError(
        "Password must contain at least 6 characters."
      );

      return;
    }


    setLoading(true);


    try {

      const response = await fetch(
        `${API}/api/auth/signup`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({

            full_name:
              fullName.trim(),

            username:
              username.trim(),

            password:
              password,

            confirm_password:
              confirmPassword

          })
        }
      );


      const data = await response.json();


      if (!response.ok) {

        throw new Error(
          data.detail ||
          "Unable to create account."
        );
      }


      setSuccess(
        "Account created successfully. You can now log in."
      );


      setFullName("");
      setUsername("");
      setPassword("");
      setConfirmPassword("");


      setTimeout(() => {

        if (onSignupSuccess) {
          onSignupSuccess();
        } else {
          onShowLogin();
        }

      }, 1200);

    }

    catch (error) {

      setError(
        error.message ||
        "Unable to connect to SmartLab AI."
      );

    }

    finally {

      setLoading(false);

    }
  }


  return (

    <div className="login-page">

      <div className="login-background-glow"></div>


      <div className="login-card signup-card">


        {/* =================================================
            BRAND
        ================================================= */}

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

        {/* =================================================
            HEADING
        ================================================= */}

        <div className="login-heading">

          <p className="login-eyebrow">
            CREATE ACCOUNT
          </p>

          <h1>
            Get started
          </h1>

          <p>
            Create your SmartLab AI teacher account.
          </p>

        </div>


        {/* =================================================
            SIGN UP FORM
        ================================================= */}

        <form
          className="login-form"
          onSubmit={handleSubmit}
        >


          {/* FULL NAME */}

          <div className="login-field">

            <label htmlFor="signup-fullname">
              Full Name
            </label>

            <input
              id="signup-fullname"
              type="text"
              value={fullName}
              onChange={(event) =>
                setFullName(event.target.value)
              }
              placeholder="Enter your full name"
              autoComplete="name"
              required
            />

          </div>


          {/* USERNAME */}

          <div className="login-field">

            <label htmlFor="signup-username">
              Username
            </label>

            <input
              id="signup-username"
              type="text"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value)
              }
              placeholder="Choose a username"
              autoComplete="username"
              required
            />

          </div>


          {/* PASSWORD */}

          <div className="login-field">

            <label htmlFor="signup-password">
              Password
            </label>

            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              placeholder="Create a password"
              autoComplete="new-password"
              required
            />

            <small className="password-hint">
              Use at least 6 characters.
            </small>

          </div>


          {/* CONFIRM PASSWORD */}

          <div className="login-field">

            <label htmlFor="signup-confirm-password">
              Confirm Password
            </label>

            <input
              id="signup-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
            />

          </div>


          {/* ERROR */}

          {error && (

            <div className="login-error">
              {error}
            </div>

          )}


          {/* SUCCESS */}

          {success && (

            <div className="login-success">
              {success}
            </div>

          )}


          {/* CREATE ACCOUNT */}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >

            {loading
              ? "Creating Account..."
              : "Create Account"
            }

          </button>

        </form>


        {/* =================================================
            LOGIN LINK
        ================================================= */}

        <div className="login-signup">

          <span>
            Already have an account?
          </span>

          <button
            type="button"
            onClick={onShowLogin}
          >
            Log In
          </button>

        </div>


        {/* =================================================
            ROLE INFORMATION
        ================================================= */}

        <div className="signup-role-info">

          <div className="signup-role-icon">
            i
          </div>

          <div>

            <strong>
              Teacher account
            </strong>

            <span>
              New accounts are registered as
              Teacher accounts.
            </span>

          </div>

        </div>


        {/* =================================================
            FOOTER
        ================================================= */}

        <div className="login-footer">

          <span>
            SmartLab AI
          </span>

          <span>
            Laboratory Monitoring System
          </span>

        </div>

      </div>

    </div>
  );
}


export default Signup;