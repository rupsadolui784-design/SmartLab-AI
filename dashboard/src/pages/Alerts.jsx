
import React, { useEffect, useMemo, useState } from "react";
import { getComputers } from "../services/api";

const API_BASE = "http://127.0.0.1:8000";
const REFRESH_INTERVAL = 5000;

/* =========================================================
   DATA HELPERS
========================================================= */

function extractList(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

function normalizeSeverity(severity) {
  const value = String(severity || "Info").toLowerCase();

  if (value === "critical") return "Critical";
  if (value === "warning" || value === "warn") return "Warning";

  return "Info";
}

function normalizeStatus(status) {
  const value = String(status || "Active").toLowerCase();

  if (["resolved", "closed", "fixed"].includes(value)) {
    return "Resolved";
  }

  if (["active", "open", "unresolved"].includes(value)) {
    return "Active";
  }

  return status || "Active";
}

/* =========================================================
   TIME FORMATTING
========================================================= */

// Timezone-less timestamps are assumed to be UTC.
// The displayed time is always Indian Standard Time.
function formatAlertTime(timestamp) {
  if (!timestamp) return "Time unavailable";

  let value = String(timestamp).trim();

  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value)) {
    value = value.replace(" ", "T");
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);

  if (!hasTimezone) {
    value += "Z";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(date) + " IST"
  );
}

function formatLastUpdated(date) {
  if (!date) return "Waiting for first successful update";

  return (
    date.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

/* =========================================================
   COMPUTER INFORMATION
========================================================= */

function getComputerForAlert(alert, computers) {
  const alertIdentifiers = [
    alert.computer_id,
    alert.computer_uuid,
    alert.computer,
    alert.hostname,
    alert.computer_name,
  ]
    .filter((value) => value !== null && value !== undefined)
    .map(String);

  if (alertIdentifiers.length === 0) return null;

  return (
    computers.find((computer) => {
      const computerIdentifiers = [
        computer.computer_id,
        computer.id,
        computer.uuid,
        computer.hostname,
        computer.host_name,
        computer.computer_name,
        computer.name,
      ]
        .filter((value) => value !== null && value !== undefined)
        .map(String);

      return alertIdentifiers.some((identifier) =>
        computerIdentifiers.includes(identifier)
      );
    }) || null
  );
}

function getComputerDisplayName(alert, computer) {
  return (
    computer?.hostname ||
    computer?.host_name ||
    computer?.computer_name ||
    computer?.name ||
    alert.hostname ||
    alert.computer_name ||
    alert.computer_id ||
    "Unknown computer"
  );
}

/* =========================================================
   HUMAN-READABLE ALERT EXPLANATIONS
========================================================= */

function getAlertExplanation(alert) {
  const rawType = String(alert.type || alert.title || "").toLowerCase();
  const rawMessage = String(alert.message || "").toLowerCase();
  const text = `${rawType} ${rawMessage}`;

  const value = alert.value;
  const hasValue = value !== null && value !== undefined && value !== "";
  const metricValue = hasValue ? String(value) : null;

  // CPU
  if (
    text.includes("cpu") ||
    text.includes("processor")
  ) {
    return {
      title: "High CPU Usage",
      description: metricValue
        ? `The reported processor reading is ${metricValue}. High CPU usage can make applications slow or unresponsive.`
        : "The monitoring system has reported high processor usage. Applications may become slow or unresponsive.",
      action:
        "Open Task Manager and check which applications are using the most CPU. Close unnecessary applications and investigate if usage stays high.",
    };
  }

  // RAM
  if (
    text.includes("ram") ||
    text.includes("memory")
  ) {
    return {
      title: "High Memory Usage",
      description: metricValue
        ? `The reported memory reading is ${metricValue}. The computer may have less memory available for other applications.`
        : "The monitoring system has reported high memory usage. This can slow down applications or cause them to stop responding.",
      action:
        "Check memory usage in Task Manager. Close unnecessary applications and investigate programs consuming excessive memory.",
    };
  }

  // Disk
  if (
    text.includes("disk") ||
    text.includes("storage") ||
    text.includes("drive space")
  ) {
    return {
      title: "Disk Space or Usage Alert",
      description: metricValue
        ? `The reported disk reading is ${metricValue}. Check the drive's available space and usage before taking action.`
        : "The monitoring system has reported a disk-related issue. Low available storage or heavy disk activity can affect performance.",
      action:
        "Check available drive space and disk activity. Remove unnecessary files only after verifying they are safe to delete.",
    };
  }

  // Offline
  if (
    text.includes("offline") ||
    text.includes("unreachable") ||
    text.includes("disconnected") ||
    text.includes("connection lost")
  ) {
    return {
      title: "Computer Unreachable",
      description:
        "The monitoring system cannot currently communicate with this computer. Its latest system information may be unavailable.",
      action:
        "Check whether the computer is powered on, verify its LAN connection, and confirm that its monitoring service is running.",
    };
  }

  // Network
  if (
    text.includes("network") ||
    text.includes("connectivity") ||
    text.includes("packet loss")
  ) {
    return {
      title: "Network Connectivity Issue",
      description:
        "A possible network problem has been reported. Communication between this computer and the monitoring system may be affected.",
      action:
        "Check the network cable or adapter, verify LAN connectivity, and investigate repeated communication failures.",
    };
  }

  // Uptime / restart
  if (
    text.includes("uptime") ||
    text.includes("restart") ||
    text.includes("reboot")
  ) {
    return {
      title: "Restart or Uptime Alert",
      description:
        "The computer's uptime or restart information has triggered an alert. Confirm whether a restart was expected.",
      action:
        "Check whether the computer was intentionally restarted. If not, review system logs and check for power or operating-system issues.",
    };
  }

  // Software
  if (
    text.includes("software") ||
    text.includes("application") ||
    text.includes("installation")
  ) {
    return {
      title: "Software Issue",
      description:
        "A possible software installation, availability, or application issue has been reported.",
      action:
        "Verify that the required laboratory software is installed and working. Review any application error messages or logs.",
    };
  }

  // Failure
  if (
    text.includes("hardware") ||
    text.includes("failure") ||
    text.includes("malfunction")
  ) {
    return {
      title: "Possible System Failure",
      description:
        "A possible hardware or system malfunction has been reported. The affected component needs further inspection.",
      action:
        "Review the original alert details and system logs. Ask a technician to inspect the computer if the issue persists.",
    };
  }

  // Threshold alerts
  if (text.includes("threshold") || text.includes("limit exceeded")) {
    return {
      title: "System Threshold Exceeded",
      description:
        "A monitored value has crossed a configured limit. Check the original alert details to identify the affected resource.",
      action:
        "Review the measured value and configured threshold. Inspect the affected resource and investigate if the condition persists.",
    };
  }

  // Generic fallback: preserve the actual alert details.
  return {
    title: alert.type || alert.title || "System Alert",
    description:
      alert.message ||
      "The monitoring system has reported an event, but additional details are unavailable.",
    action:
      "Review the original alert information and the affected computer's current status before taking corrective action.",
  };
}

/* =========================================================
   SEVERITY STYLES
========================================================= */

function getSeverityColor(severity) {
  switch (normalizeSeverity(severity)) {
    case "Critical":
      return "var(--red)";
    case "Warning":
      return "var(--yellow)";
    default:
      return "var(--cyan)";
  }
}

function getSeverityBackground(severity) {
  switch (normalizeSeverity(severity)) {
    case "Critical":
      return "rgba(255, 92, 92, 0.07)";
    case "Warning":
      return "rgba(245, 185, 66, 0.07)";
    default:
      return "rgba(39, 217, 208, 0.05)";
  }
}

function getCountCardStyle(count, warningLimit = 2) {
  if (count === 0) {
    return {
      color: "var(--green)",
      background: "rgba(50, 213, 131, 0.06)",
      border: "1px solid rgba(50, 213, 131, 0.30)",
    };
  }

  if (count <= warningLimit) {
    return {
      color: "var(--yellow)",
      background: "rgba(245, 185, 66, 0.07)",
      border: "1px solid rgba(245, 185, 66, 0.35)",
    };
  }

  return {
    color: "var(--red)",
    background: "rgba(255, 92, 92, 0.07)",
    border: "1px solid rgba(255, 92, 92, 0.35)",
  };
}

/* =========================================================
   ALERTS COMPONENT
========================================================= */

function Alerts() {
  const [severityFilter, setSeverityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [alerts, setAlerts] = useState([]);
  const [computers, setComputers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [computerNotice, setComputerNotice] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  /* =========================================================
     LOAD ALERTS AND COMPUTER DATA
  ========================================================= */

  useEffect(() => {
    let mounted = true;
    let requestInProgress = false;

    async function loadData() {
      if (requestInProgress) return;
      requestInProgress = true;

      try {
        const response = await fetch(`${API_BASE}/api/alerts`, {
          headers: { Accept: "application/json" },
        });

        if (!response.ok) {
          throw new Error(`Alerts API returned HTTP ${response.status}.`);
        }

        const data = await response.json();

        const validList =
          Array.isArray(data) ||
          Array.isArray(data?.alerts) ||
          Array.isArray(data?.items);

        if (!validList) {
          throw new Error("The alerts API returned an unexpected response.");
        }

        if (!mounted) return;

        setAlerts(extractList(data, "alerts"));
        setLastUpdated(new Date());
        setError("");

        // Computer details are loaded independently.
        try {
          const computerData = await getComputers();

          if (!mounted) return;

          setComputers(extractList(computerData, "computers"));
          setComputerNotice("");
        } catch (computerError) {
          console.error("Unable to refresh computer information:", computerError);

          if (mounted) {
            setComputerNotice(
              "Computer details could not be refreshed. Some alerts may show an unknown computer."
            );
          }
        }
      } catch (err) {
        console.error("Unable to load alerts:", err);

        if (mounted) {
          setError(
            "Unable to refresh alerts. Check that the SmartLab AI backend is running."
          );
        }
      } finally {
        requestInProgress = false;

        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadData();

    const interval = setInterval(loadData, REFRESH_INTERVAL);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  /* =========================================================
     SEARCH, FILTER, AND SORT
  ========================================================= */

  const filteredAlerts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return alerts
      .filter((alert) => {
        const severity = normalizeSeverity(alert.severity);
        const status = normalizeStatus(alert.status);
        const computer = getComputerForAlert(alert, computers);
        const computerName = getComputerDisplayName(alert, computer);

        const matchesSeverity =
          severityFilter === "All" || severity === severityFilter;

        const matchesStatus =
          statusFilter === "All" || status === statusFilter;

        const searchableText = [
          alert.type,
          alert.title,
          alert.message,
          alert.id,
          alert.alert_id,
          alert.computer_id,
          computerName,
          severity,
          status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return (
          matchesSeverity &&
          matchesStatus &&
          (!query || searchableText.includes(query))
        );
      })
      .sort((a, b) => {
        function priority(alert) {
          const status = normalizeStatus(alert.status);
          const severity = normalizeSeverity(alert.severity);

          if (status === "Active" && severity === "Critical") return 1;
          if (status === "Active" && severity === "Warning") return 2;
          if (status === "Active" && severity === "Info") return 3;
          if (severity === "Critical") return 4;
          if (severity === "Warning") return 5;

          return 6;
        }

        return priority(a) - priority(b);
      });
  }, [alerts, computers, severityFilter, statusFilter, searchQuery]);

  /* =========================================================
     SUMMARY COUNTS
  ========================================================= */

  const activeAlerts = alerts.filter(
    (alert) => normalizeStatus(alert.status) === "Active"
  ).length;

  const criticalAlerts = alerts.filter(
    (alert) =>
      normalizeStatus(alert.status) === "Active" &&
      normalizeSeverity(alert.severity) === "Critical"
  ).length;

  const warningAlerts = alerts.filter(
    (alert) =>
      normalizeStatus(alert.status) === "Active" &&
      normalizeSeverity(alert.severity) === "Warning"
  ).length;

  const resolvedAlerts = alerts.filter(
    (alert) => normalizeStatus(alert.status) === "Resolved"
  ).length;

  const activeCardStyle = getCountCardStyle(activeAlerts, 2);
  const criticalCardStyle = getCountCardStyle(criticalAlerts, 1);
  const warningCardStyle = getCountCardStyle(warningAlerts, 2);

  const resolvedCardStyle = {
    color: resolvedAlerts > 0 ? "var(--green)" : "var(--cyan)",
    background:
      resolvedAlerts > 0
        ? "rgba(50, 213, 131, 0.06)"
        : "rgba(39, 217, 208, 0.05)",
    border:
      resolvedAlerts > 0
        ? "1px solid rgba(50, 213, 131, 0.30)"
        : "1px solid rgba(39, 217, 208, 0.30)",
  };

  /* =========================================================
     SUMMARY CARD
  ========================================================= */

  function renderMetricCard(title, count, subtitle, style) {
    return (
      <div
        className="metric-card"
        style={{
          background: style.background,
          border: style.border,
          borderRadius: "12px",
          padding: "20px",
          minWidth: 0,
        }}
      >
        <div className="metric-title">{title}</div>

        <div
          className="metric-value"
          style={{ color: style.color, marginTop: "8px" }}
        >
          {count}
        </div>

        <div className="metric-subtitle">{subtitle}</div>
      </div>
    );
  }

  /* =========================================================
     PAGE
  ========================================================= */

  return (
    <main className="page-content">
      {/* HEADER */}

      <p className="eyebrow">SYSTEM MONITORING</p>

      <h1>Alerts</h1>

      <p className="welcome-text">
        Understand computer issues, identify their impact, and follow
        recommended steps to investigate them.
      </p>

      {/* MONITORING STATUS */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginTop: "12px",
          marginBottom: "20px",
          fontSize: "12px",
          color: "var(--muted, #91a5b8)",
        }}
      >
        <span
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: error
              ? "var(--red)"
              : loading
              ? "var(--yellow)"
              : "var(--green)",
            display: "inline-block",
          }}
        />

        <span>
          {error
            ? "Connection issue"
            : loading
            ? "Loading alert data..."
            : "Automatic refresh every 5 seconds"}
        </span>

        <span>Last successful update: {formatLastUpdated(lastUpdated)}</span>
      </div>

      {/* SUMMARY CARDS */}

      <div className="metrics-grid alerts-metrics">
        {renderMetricCard(
          "ACTIVE ALERTS",
          activeAlerts,
          "Currently requiring attention",
          activeCardStyle
        )}

        {renderMetricCard(
          "CRITICAL",
          criticalAlerts,
          "Active critical alerts",
          criticalCardStyle
        )}

        {renderMetricCard(
          "WARNINGS",
          warningAlerts,
          "Active warning alerts",
          warningCardStyle
        )}

        {renderMetricCard(
          "RESOLVED",
          resolvedAlerts,
          "Alerts marked as resolved",
          resolvedCardStyle
        )}
      </div>

      {/* ALERT MANAGEMENT */}

      <section className="panel alerts-panel">
        <div className="panel-header alerts-panel-header">
          <div>
            <div className="panel-label">SYSTEM EVENTS</div>
            <h2>Alert Management</h2>

            <p className="welcome-text" style={{ marginTop: "6px" }}>
              Critical active alerts appear first. Each alert includes an
              explanation and a suggested action.
            </p>
          </div>

          <div className="alerts-count">
            Showing {filteredAlerts.length} of {alerts.length} alerts
          </div>
        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="alerts-error"
            role="alert"
            style={{ marginBottom: "12px" }}
          >
            {error}
            {alerts.length > 0 && (
              <span> Previously retrieved alerts are still displayed.</span>
            )}
          </div>
        )}

        {computerNotice && (
          <div
            className="alerts-error"
            role="status"
            style={{
              marginBottom: "12px",
              borderColor: "rgba(245, 185, 66, 0.35)",
            }}
          >
            {computerNotice}
          </div>
        )}

        {/* SEARCH AND FILTERS */}

        <div
          className="alerts-filters"
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search computer, alert or message..."
            aria-label="Search alerts"
          />

          <select
            value={severityFilter}
            onChange={(event) => setSeverityFilter(event.target.value)}
            aria-label="Filter by severity"
          >
            <option value="All">All Severity</option>
            <option value="Critical">Critical</option>
            <option value="Warning">Warning</option>
            <option value="Info">Info</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        {/* ALERT LIST */}

        <div className="alerts-list" aria-live="polite">
          {loading && alerts.length === 0 && (
            <div className="alerts-empty">Loading alerts...</div>
          )}

          {!loading && !error && alerts.length === 0 && (
            <div className="alerts-empty">
              No alerts have been generated yet.
              <p>
                Alerts will appear here when the monitoring system detects
                an event.
              </p>
            </div>
          )}

          {filteredAlerts.map((alert, index) => {
            const severity = normalizeSeverity(alert.severity);
            const status = normalizeStatus(alert.status);
            const computer = getComputerForAlert(alert, computers);
            const computerName = getComputerDisplayName(alert, computer);
            const explanation = getAlertExplanation(alert);

            const timestamp =
              alert.time ??
              alert.timestamp ??
              alert.created_at ??
              alert.createdAt;

            const alertId = alert.id ?? alert.alert_id ?? `alert-${index}`;
            const severityColor = getSeverityColor(severity);

            return (
              <div
                key={alertId}
                className={`alert-row ${severity.toLowerCase()}`}
              >
                {/* SEVERITY ICON */}

                <div className="alert-severity-bar" />

                <div
                  className="alert-icon"
                  style={{
                    background: getSeverityBackground(severity),
                    color: severityColor,
                  }}
                  title={`${severity} severity`}
                  aria-label={`${severity} severity`}
                >
                  {severity === "Critical"
                    ? "!"
                    : severity === "Warning"
                    ? "⚠"
                    : "i"}
                </div>

                {/* ALERT DETAILS */}

                <div className="alert-main">
                  <div className="alert-pc-name">
                    <span
                      className="pc-status-dot"
                      style={{
                        background:
                          status === "Resolved"
                            ? "var(--green)"
                            : severityColor,
                      }}
                    />

                    {computerName}
                  </div>

                  <div className="alert-title-row">
                    <span className="alert-type">
                      {explanation.title}
                    </span>

                    <span
                      className="alert-severity-badge"
                      style={{
                        color: severityColor,
                        background: getSeverityBackground(severity),
                      }}
                    >
                      {severity.toUpperCase()}
                    </span>
                  </div>

                  {/* WHAT HAPPENED */}

                  <div
                    style={{
                      marginTop: "10px",
                      padding: "12px",
                      borderRadius: "8px",
                      background: "rgba(255, 255, 255, 0.025)",
                      border: "1px solid rgba(255, 255, 255, 0.06)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        letterSpacing: "0.5px",
                        color: "var(--muted, #91a5b8)",
                        marginBottom: "5px",
                      }}
                    >
                      WHAT HAPPENED
                    </div>

                    <p className="alert-message" style={{ margin: 0 }}>
                      {explanation.description}
                    </p>
                  </div>

                  {/* RECOMMENDED ACTION */}

                  <div
                    style={{
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "8px",
                      background: "rgba(39, 217, 208, 0.04)",
                      border: "1px solid rgba(39, 217, 208, 0.14)",
                    }}
                  >
                    <div
                      style={{
                        color: "var(--cyan)",
                        fontSize: "11px",
                        fontWeight: 600,
                        letterSpacing: "0.5px",
                        marginBottom: "5px",
                      }}
                    >
                      RECOMMENDED ACTION
                    </div>

                    <p className="alert-message" style={{ margin: 0 }}>
                      {explanation.action}
                    </p>
                  </div>

                  {/* ORIGINAL DETAILS */}

                  <details style={{ marginTop: "10px" }}>
                    <summary
                      style={{
                        cursor: "pointer",
                        color: "var(--muted, #91a5b8)",
                        fontSize: "12px",
                      }}
                    >
                      View original alert details
                    </summary>

                    <div style={{ marginTop: "8px" }}>
                      <p className="alert-message">
                        <strong>Original type:</strong>{" "}
                        {alert.type || alert.title || "Not provided"}
                      </p>

                      <p className="alert-message">
                        <strong>Original message:</strong>{" "}
                        {alert.message || "Not provided"}
                      </p>

                      <p className="alert-message">
                        <strong>Reported value:</strong>{" "}
                        {alert.value !== null && alert.value !== undefined
                          ? String(alert.value)
                          : "Not provided"}
                      </p>
                    </div>
                  </details>

                  {/* TIMESTAMP */}

                  <div className="alert-meta">
                    <span>Alert #{String(alertId)}</span>
                    <span>{formatAlertTime(timestamp)}</span>
                  </div>
                </div>

                {/* STATUS AND VALUE */}

                <div className="alert-value">
                  <div
                    className="alert-value-number"
                    style={{ color: severityColor }}
                  >
                    {alert.value !== null && alert.value !== undefined
                      ? String(alert.value)
                      : "—"}
                  </div>

                  <div
                    className={`alert-status ${
                      status === "Active" ? "active" : "resolved"
                    }`}
                  >
                    {status}
                  </div>
                </div>
              </div>
            );
          })}

          {!loading && filteredAlerts.length === 0 && (
            <div className="alerts-empty">
              {error && alerts.length === 0
                ? "Alert data is currently unavailable. Check your backend connection."
                : alerts.length > 0
                ? "No alerts match your search and filter settings."
                : ""}
            </div>
          )}

<style>{`
        
/* =========================================================
   ALERT SEARCH BAR
========================================================= */

.alerts-filters input[type="search"] {
  flex: 1;
  min-width: 240px;
  height: 44px;
  padding: 0 15px;

  background: var(--card, #0d2133);
  color: var(--text, #f5f7fa);

  border: 1px solid var(--border, #183a52);
  border-radius: 10px;

  font-family: inherit;
  font-size: 13px;
  outline: none;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

/* Placeholder */

.alerts-filters input[type="search"]::placeholder {
  color: var(--muted, #91a5b8);
  opacity: 0.85;
}

/* Hover */

.alerts-filters input[type="search"]:hover {
  border-color: rgba(39, 217, 208, 0.45);
}

/* Focus */

.alerts-filters input[type="search"]:focus {
  border-color: var(--cyan, #27d9d0);
  box-shadow: 0 0 0 3px rgba(39, 217, 208, 0.10);
  background: var(--card-light, #10283d);
}

/* Search clear button */

.alerts-filters input[type="search"]::-webkit-search-cancel-button {
  cursor: pointer;
  filter: grayscale(1) brightness(1.8);
}

/* =========================================================
   ALERT FILTER DROPDOWNS
========================================================= */

.alerts-filters select {
  min-width: 150px;
  height: 44px;
  padding: 0 35px 0 13px;

  background-color: var(--card, #0d2133);
  color: var(--text, #f5f7fa);

  border: 1px solid var(--border, #183a52);
  border-radius: 10px;

  font-family: inherit;
  font-size: 13px;
  outline: none;
  cursor: pointer;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.alerts-filters select:hover {
  border-color: rgba(39, 217, 208, 0.45);
}

.alerts-filters select:focus {
  border-color: var(--cyan, #27d9d0);
  box-shadow: 0 0 0 3px rgba(39, 217, 208, 0.10);
}

.alerts-filters select option {
  background: var(--card, #0d2133);
  color: var(--text, #f5f7fa);
}

/* =========================================================
   RESPONSIVE
========================================================= */

@media (max-width: 768px) {
  .alerts-filters input[type="search"] {
    flex: 1 1 100%;
    min-width: 0;
  }

  .alerts-filters select {
    flex: 1;
    min-width: 0;
  }
}
  `}</style>

        </div>
      </section>
    </main>
    
  );
}

export default Alerts;