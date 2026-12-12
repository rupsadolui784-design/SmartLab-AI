import React, { useEffect, useState } from "react";

import { getComputerMetrics } from "../services/api";

function PCDetailsPanel({ pc, onClose, onViewAnalysis }) {

  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {

    if (!pc) {
      setMetrics(null);
      return;
    }

    async function loadMetrics() {

      try {

        setLoading(true);

        const data = await getComputerMetrics(
          pc.computer_id,
          1
        );

        if (data && data.length > 0) {
          setMetrics(data[data.length - 1]);
        }

      } catch (error) {

        console.error(
          "Failed to load PC metrics:",
          error
        );

      } finally {

        setLoading(false);

      }
    }

    loadMetrics();

  }, [pc]);


  if (!pc) return null;


  const status =
    pc.status?.toLowerCase() || "offline";


  /*
   * Use the latest metric values.
   * If metrics haven't loaded yet, show "--".
   */

  const cpu =
    metrics?.cpu_percent ?? "--";

  const ram =
    metrics?.ram_percent ?? "--";

  const disk =
    metrics?.disk_percent ?? "--";

  const health =
    metrics?.health_score ??
    pc.last_health_score ??
    0;

  const anomaly =
    metrics?.anomaly_score ?? null;

  const recommendation =
    metrics?.recommendation ??
    "Monitoring system is analyzing this computer.";


  /*
   * Network values are stored by the backend
   * as total MB sent/received.
   */

  const networkSent =
    metrics?.network_sent_mb;

  const networkReceived =
    metrics?.network_recv_mb;


  const formatNetwork = (value) => {

    if (value === undefined || value === null) {
      return "--";
    }

    if (value >= 1024) {
      return `${(value / 1024).toFixed(2)} GB`;
    }

    return `${value.toFixed(1)} MB`;
  };


  const riskLevel =
    status === "warning"
      ? "HIGH"
      : status === "offline"
      ? "CRITICAL"
      : "LOW";


  return (

    <div
      className="details-overlay"
      onClick={onClose}
    >

      <div
        className="details-panel"
        onClick={(e) => e.stopPropagation()}
      >

        {/* =========================
            CLOSE
        ========================= */}

        <button
          className="close-button"
          onClick={onClose}
        >
          ×
        </button>


        {/* =========================
            COMPUTER TITLE
        ========================= */}

        <div className="details-title">

          <div
            className={`large-pc-icon ${status}`}
          >
            🖥
          </div>

          <div>

            <h2>
              {pc.computer_id}
            </h2>

            <span>
              {pc.hostname || "Computer"}
            </span>

          </div>

        </div>


        {/* =========================
            STATUS
        ========================= */}

        <div
          className={`details-status ${status}`}
        >

          <span></span>

          {status.toUpperCase()}

        </div>


        {/* =========================
            HEALTH SCORE
        ========================= */}

        <div className="ashi-box">

          <span>
            SMARTLAB HEALTH SCORE
          </span>

          <div>

            <strong>
              {Number(health).toFixed(0)}
            </strong>

            <small>
              /100
            </small>

          </div>

          <div>

            <i
              style={{
                width: `${health}%`
              }}
            ></i>

          </div>

        </div>


        {/* =========================
            LIVE METRICS
        ========================= */}

        <div className="details-metrics">


          {/* CPU */}

          <div className="detail-metric">

            <span>
              CPU UTILIZATION
            </span>

            <strong>
              {cpu === "--"
                ? "--"
                : `${Number(cpu).toFixed(1)}%`}
            </strong>

          </div>


          {/* RAM */}

          <div className="detail-metric">

            <span>
              RAM UTILIZATION
            </span>

            <strong>
              {ram === "--"
                ? "--"
                : `${Number(ram).toFixed(1)}%`}
            </strong>

          </div>


          {/* DISK */}

          <div className="detail-metric">

            <span>
              DISK UTILIZATION
            </span>

            <strong>
              {disk === "--"
                ? "--"
                : `${Number(disk).toFixed(1)}%`}
            </strong>

          </div>


          {/* NETWORK */}

          <div className="detail-metric">

            <span>
              NETWORK SENT
            </span>

            <strong>
              {formatNetwork(networkSent)}
            </strong>

          </div>


          {/* NETWORK RECEIVED */}

          <div className="detail-metric">

            <span>
              NETWORK RECEIVED
            </span>

            <strong>
              {formatNetwork(networkReceived)}
            </strong>

          </div>


          {/* UPTIME */}

          <div className="detail-metric">

            <span>
              SYSTEM UPTIME
            </span>

            <strong>
              {metrics?.uptime_hours != null
                ? `${Number(metrics.uptime_hours).toFixed(1)} h`
                : "--"}
            </strong>

          </div>

        </div>


        {/* =========================
            LOADING
        ========================= */}

        {loading && (

          <div
            style={{
              marginTop: "12px",
              color: "var(--muted-dark)",
              fontSize: "10px"
            }}
          >
            Loading latest metrics...
          </div>

        )}


        {/* =========================
            AI PREDICTION
        ========================= */}

        <div className="prediction-box">

          <div className="prediction-header">
            ✦ AI PREDICTION
          </div>


          <h3>
            Performance Analysis
          </h3>


          <p>
            {recommendation}
          </p>


          <div className="prediction-risk">

            <span>
              Risk Level
            </span>

            <strong>
              {riskLevel}
            </strong>

          </div>


          {anomaly !== null && (

            <div
              className="prediction-risk"
            >

              <span>
                Anomaly Score
              </span>

              <strong>
                {Number(anomaly).toFixed(2)}
              </strong>

            </div>

          )}

        </div>


        {/* =========================
            COMPUTER INFORMATION
        ========================= */}

        <div
          style={{
            marginTop: "15px",
            padding: "14px",
            border: "1px solid var(--border)",
            borderRadius: "9px",
            background: "#0d2133"
          }}
        >

          <p
            className="panel-label"
            style={{ marginBottom: "12px" }}
          >
            SYSTEM INFORMATION
          </p>


          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px"
            }}
          >

            <div>

              <span
                style={{
                  display: "block",
                  color: "var(--muted-dark)",
                  fontSize: "9px"
                }}
              >
                IP ADDRESS
              </span>

              <strong
                style={{
                  display: "block",
                  marginTop: "4px",
                  fontSize: "11px"
                }}
              >
                {pc.ip_address || "--"}
              </strong>

            </div>


            <div>

              <span
                style={{
                  display: "block",
                  color: "var(--muted-dark)",
                  fontSize: "9px"
                }}
              >
                RAM
              </span>

              <strong
                style={{
                  display: "block",
                  marginTop: "4px",
                  fontSize: "11px"
                }}
              >
                {pc.ram_gb
                  ? `${pc.ram_gb} GB`
                  : "--"}
              </strong>

            </div>


            <div>

              <span
                style={{
                  display: "block",
                  color: "var(--muted-dark)",
                  fontSize: "9px"
                }}
              >
                OPERATING SYSTEM
              </span>

              <strong
                style={{
                  display: "block",
                  marginTop: "4px",
                  fontSize: "11px"
                }}
              >
                {pc.os_name || "--"}
              </strong>

            </div>


            <div>

              <span
                style={{
                  display: "block",
                  color: "var(--muted-dark)",
                  fontSize: "9px"
                }}
              >
                CPU MODEL
              </span>

              <strong
                style={{
                  display: "block",
                  marginTop: "4px",
                  fontSize: "11px"
                }}
              >
                {pc.cpu_model || "--"}
              </strong>

            </div>

          </div>

        </div>


        {/* =========================
            FULL ANALYSIS BUTTON
        ========================= */}

        <button
        className="analysis-button"
        onClick={() => {
          if (onViewAnalysis && pc) {
            onViewAnalysis(pc);
          }
          }}
          >
            View Full Analysis →
          </button>

      </div>

    </div>

  );
}

export default PCDetailsPanel;