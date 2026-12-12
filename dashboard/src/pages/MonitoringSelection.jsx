import React, { useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

function MonitoringSelection({ onSelectMode }) {

  const [mode, setMode] = useState("");
  const [numberOfPCs, setNumberOfPCs] = useState(5);

  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  async function handleContinue() {

    setError("");

    if (!mode) {
      return;
    }

    if (mode === "simulator") {

      const number = Number(numberOfPCs);

      if (
        !Number.isInteger(number) ||
        number < 1
      ) {
        setError(
          "Please enter a valid positive whole number."
        );

        return;
      }

      setStarting(true);

      try {

        const response = await fetch(
          `${API_BASE}/api/monitoring/start`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json"
            },

            body: JSON.stringify({
              mode: "simulator",
              number_of_pcs: number
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {

          throw new Error(
            data.detail ||
            "Unable to start simulator."
          );

        }

        onSelectMode({
          mode: "simulator",
          numberOfPCs: number
        });

      } catch (error) {

        console.error(
          "Unable to start simulator:",
          error
        );

        setError(
          error.message ||
          "Unable to start simulator."
        );

      } finally {

        setStarting(false);

      }

      return;
    }


    /* ================================================
       REAL MONITORING
    ================================================ */

    setStarting(true);

    try {

      const response = await fetch(
        `${API_BASE}/api/monitoring/start`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({
            mode: "real"
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(
          data.detail ||
          "Unable to start real monitoring."
        );

      }

      onSelectMode({
        mode: "real"
      });

    } catch (error) {

      console.error(
        "Unable to start real monitoring:",
        error
      );

      setError(
        error.message ||
        "Unable to start real monitoring."
      );

    } finally {

      setStarting(false);

    }
  }


  return (
    <div className="monitoring-selection">

      <div className="selection-card">

        <div className="selection-header">

          <div className="selection-logo">
            SMARTLAB AI
          </div>

          <h1>
            Monitoring Setup
          </h1>

          <p>
            Select how you want to monitor the
            laboratory computers.
          </p>

        </div>


        <div className="mode-options">

          {/* =================================================
              SIMULATOR
          ================================================= */}

          <button
            type="button"
            className={`mode-card ${
              mode === "simulator"
                ? "selected"
                : ""
            }`}
            onClick={() => {
              setMode("simulator");
              setError("");
            }}
            disabled={starting}
          >

            <div className="mode-icon">
              ⚙
            </div>

            <div className="mode-content">

              <h2>
                Simulator
              </h2>

              <p>
                Monitor virtual laboratory computers
                using simulated system data.
              </p>

            </div>

          </button>


          {/* =================================================
              REAL MONITORING
          ================================================= */}

          <button
            type="button"
            className={`mode-card ${
              mode === "real"
                ? "selected"
                : ""
            }`}
            onClick={() => {
              setMode("real");
              setError("");
            }}
            disabled={starting}
          >

            <div className="mode-icon">
              🖥
            </div>

            <div className="mode-content">

              <h2>
                Real Monitoring
              </h2>

              <p>
                Monitor actual laboratory computers
                using the SmartLab monitoring agent.
              </p>

            </div>

          </button>

        </div>


        {/* =================================================
            SIMULATOR SETTINGS
        ================================================= */}

        {mode === "simulator" && (

          <div className="simulator-settings">

            <label htmlFor="numberOfPCs">
              Number of Virtual PCs
            </label>

            <input
              id="numberOfPCs"
              type="number"
              min="1"
              step="1"
              value={numberOfPCs}
              disabled={starting}
              onChange={(event) =>
                setNumberOfPCs(
                  event.target.value
                )
              }
            />

            <span>
              Enter any positive whole number.
            </span>

          </div>

        )}


        {/* =================================================
            ERROR
        ================================================= */}

        {error && (

          <div className="selection-error">
            {error}
          </div>

        )}


        {/* =================================================
            CONTINUE
        ================================================= */}

        <button
          type="button"
          className="continue-button"
          disabled={
            !mode ||
            starting
          }
          onClick={handleContinue}
        >

          {starting
            ? "Starting Monitoring..."
            : "Continue"
          }

        </button>

      </div>

    </div>
  );
}

export default MonitoringSelection;