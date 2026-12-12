
import React, { useCallback, useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";
const REFRESH_INTERVAL = 5000;

// ================================================
// HELPER FUNCTIONS
// ================================================

function getStatus(pc) {
  return String(
    pc?.status ||
      pc?.overall_status ||
      pc?.health_status ||
      pc?.alert_level ||
      "unknown"
  ).toLowerCase();
}

function formatDateTime(value) {
  if (!value) return "—";

  let timestamp = String(value).trim();

  // Backend timestamps without a timezone are stored in UTC.
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp);

  if (!hasTimezone) {
    timestamp = `${timestamp.replace(" ", "T")}Z`;
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function getMetric(pc, keys) {
  for (const key of keys) {
    if (
      pc?.[key] !== undefined &&
      pc?.[key] !== null &&
      pc?.[key] !== ""
    ) {
      const value = Number(pc[key]);
      if (Number.isFinite(value)) return value;
    }
  }

  return null;
}


function getMetrics(pc) {
  return {
    cpu: getMetric(pc, [
      "cpu_usage",
      "cpu_percent",
      "cpu",
    ]),
    ram: getMetric(pc, [
      "ram_usage",
      "ram_percent",
      "ram",
    ]),
    disk: getMetric(pc, [
      "disk_usage",
      "disk_percent",
      "disk",
    ]),
    health: getMetric(pc, [
      "last_health_score",
      "health_score",
      "ashi",
    ]),
  };
}


function getComputerId(pc) {
  return String(pc?.computer_id ?? pc?.id ?? "");
}

function getComputerName(pc) {
  return (
    pc?.hostname ||
    pc?.computer_name ||
    pc?.name ||
    getComputerId(pc) ||
    "Unknown computer"
  );
}

function isOffline(pc) {
  const status = getStatus(pc);
  return status.includes("offline") || status === "disconnected";
}



function getComputerWarningRank(pc) {
  const { cpu, ram, disk, health } = getMetrics(pc);
  const status = getStatus(pc);

  let score = 0;

  if (isOffline(pc)) score += 10000;

  if (status.includes("critical")) {
    score += 5000;
  } else if (
    status.includes("warning") ||
    status.includes("degraded")
  ) {
    score += 1000;
  }

  if (health !== null) {
    score += (100 - Math.max(0, Math.min(100, health))) * 20;
  }

  score += Math.max(cpu ?? 0, ram ?? 0, disk ?? 0) * 10;

  if (cpu !== null && cpu >= 80) score += 300;
  if (ram !== null && ram >= 80) score += 300;
  if (disk !== null && disk >= 85) score += 300;

  return score;
}

// ================================================
// AUTOMATIC RECOMMENDATIONS
// ================================================

function getRecommendedIssueType(pc) {
  if (!pc) return "Other";

  const status = getStatus(pc).toLowerCase();
  const { cpu, ram, disk, health } = getMetrics(pc);

  // Network-related issues
  if (isOffline(pc) || status.includes("offline")) {
    return "Network";
  }

  // High resource usage
  if (
    (cpu !== null && cpu >= 80) ||
    (ram !== null && ram >= 80)
  ) {
    return "Performance";
  }

  if (disk !== null && disk >= 85) {
    return "Hardware";
  }

  // Use health score when utilization metrics are unavailable
  if (health !== null && health < 40) {
    return "Hardware";
  }

  if (health !== null && health < 60) {
    return "Performance";
  }

  if (
    status.includes("critical") ||
    status.includes("warning") ||
    status.includes("degraded")
  ) {
    return "Performance";
  }

  return "Other";
}

function getRecommendedPriority(pc) {
  if (!pc) return "Medium";

  const status = getStatus(pc);
  const { cpu, ram, disk, health } = getMetrics(pc);

  const maxUsage = Math.max(cpu ?? 0, ram ?? 0, disk ?? 0);

  if (
    maxUsage >= 95 ||
    (health !== null && health < 30) ||
    status.includes("critical")
  ) {
    return "Critical";
  }

  if (
    maxUsage >= 90 ||
    (health !== null && health < 50)
  ) {
    return "High";
  }

  if (
    (cpu !== null && cpu >= 80) ||
    (ram !== null && ram >= 80) ||
    (disk !== null && disk >= 85) ||
    (health !== null && health < 70) ||
    status.includes("warning") ||
    status.includes("degraded")
  ) {
    return "Medium";
  }

  if (isOffline(pc)) return "Medium";

  return "Low";
}

function generateIssueDescription(pc) {
  if (!pc) return "";

  const status = getStatus(pc);
  const { cpu, ram, disk, health } = getMetrics(pc);
  const name = getComputerName(pc);
  const findings = [];

  if (isOffline(pc)) {
    findings.push(
      `${name} is reported as offline and may not be sending current monitoring data. Check its power, network connection, and monitoring agent.`
    );
  } else if (status.includes("critical")) {
    findings.push(
      `${name} is reporting a critical system status. Inspect the computer to identify the underlying cause.`
    );
  } else if (
    status.includes("warning") ||
    status.includes("degraded")
  ) {
    findings.push(
      `${name} is reporting a system warning. Review its current metrics and system status.`
    );
  }

  if (cpu !== null && cpu >= 80) {
    findings.push(
      `CPU usage is ${cpu.toFixed(1)}%, above the 80% warning threshold. This may cause slow processing.`
    );
  }

  if (ram !== null && ram >= 80) {
    findings.push(
      `RAM usage is ${ram.toFixed(1)}%, above the 80% warning threshold. This may reduce available memory for applications.`
    );
  }

  if (disk !== null && disk >= 85) {
    findings.push(
      `Disk usage is ${disk.toFixed(1)}%, above the 85% warning threshold. Free up storage if necessary.`
    );
  }

  if (health !== null && health < 70) {
    findings.push(
      `The SmartLab health score is ${health.toFixed(1)}/100, below 70. Investigate the metrics contributing to the reduced score.`
    );
  }

  if (findings.length === 0) {
    const readings = [];

    if (cpu !== null) readings.push(`CPU ${cpu.toFixed(1)}%`);
    if (ram !== null) readings.push(`RAM ${ram.toFixed(1)}%`);
    if (disk !== null) readings.push(`Disk ${disk.toFixed(1)}%`);

    if (health !== null) {
      readings.push(`Health ${health.toFixed(1)}/100`);
    }

    if (readings.length > 0) {
      return (
        `${name} has no detected threshold breach in the available readings: ` +
        `${readings.join(", ")}. Describe any additional issue observed.`
      );
    }

    return (
      `${name} has insufficient monitoring data to identify a specific problem. ` +
      "Check the latest system readings and describe the observed issue."
    );
  }

  return findings.join(" ");
}

function toList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.value)) return data.value;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.computers)) return data.computers;
  if (Array.isArray(data?.issues)) return data.issues;
  return [];
}

function normalizeStatusClass(status) {
  return String(status || "Open")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

// ================================================
// ISSUE REPORTS COMPONENT
// ================================================

function IssueReports({ user }) {
  const role = String(user?.role || "").toLowerCase();

  const canSubmit = role === "teacher" || role === "admin";
  const canUpdateStatus = role === "technician" || role === "admin";

  const [computers, setComputers] = useState([]);
  const [reports, setReports] = useState([]);

  const [computerId, setComputerId] = useState("");
  const [issueType, setIssueType] = useState("Other");
  const [priority, setPriority] = useState("Low");
  const [description, setDescription] = useState("");

  const [manualComputer, setManualComputer] = useState(false);
  const [manualIssueType, setManualIssueType] = useState(false);
  const [manualPriority, setManualPriority] = useState(false);
  const [manualDescription, setManualDescription] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingIssueId, setUpdatingIssueId] = useState(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Search and filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  // ================================================
  // APPLY AUTOMATIC RECOMMENDATIONS
  // ================================================

  const applyRecommendations = useCallback(
    (pc, force = false) => {
      if (!pc) {
        setIssueType("Other");
        setPriority("Low");
        setDescription("");
        return;
      }

      if (force || !manualIssueType) {
        setIssueType(getRecommendedIssueType(pc));
      }

      if (force || !manualPriority) {
        setPriority(getRecommendedPriority(pc));
      }

      if (force || !manualDescription) {
        setDescription(generateIssueDescription(pc));
      }
    },
    [manualIssueType, manualPriority, manualDescription]
  );

  // ================================================
  // FETCH COMPUTERS AND REPORTS
  // ================================================

  const loadData = useCallback(async () => {
    try {
      const [computerResponse, reportResponse] = await Promise.all([
        fetch(`${API}/api/computers`),
        fetch(`${API}/api/issues`),
      ]);

      if (!computerResponse.ok) {
        throw new Error("Unable to load computers.");
      }

      if (!reportResponse.ok) {
        throw new Error("Unable to load issue reports.");
      }

      const computerData = await computerResponse.json();
      const reportData = await reportResponse.json();

      const computerList = toList(computerData);
      const reportList = toList(reportData);

      setComputers(computerList);
      setReports(reportList);
      setError("");

      
let selectedPC;

if (manualComputer) {
  // Keep the computer selected by the user.
  selectedPC = computerList.find(
    (pc) => getComputerId(pc) === String(computerId)
  );
} else {
  // Automatically select the computer requiring the most attention.
  selectedPC = [...computerList].sort(
    (a, b) =>
      getComputerWarningRank(b) - getComputerWarningRank(a)
  )[0];

  if (selectedPC) {
    setComputerId(getComputerId(selectedPC));
  }
}

if (selectedPC) {
  // Refresh the recommendations from the latest monitoring readings.
  applyRecommendations(selectedPC);
} else {
  setComputerId("");
  setIssueType("Other");
  setPriority("Low");
  setDescription("");
}

    } catch (err) {
      setError(err.message || "Unable to load issue reports.");
    } finally {
      setLoading(false);
    }
  }, [manualComputer, computerId, applyRecommendations]);

  useEffect(() => {
    loadData();

    const timer = setInterval(loadData, REFRESH_INTERVAL);

    return () => clearInterval(timer);
  }, [loadData]);

  // ================================================
  // CHANGE COMPUTER
  // ================================================

  function handleComputerChange(selectedId) {
    setComputerId(selectedId);
    setManualComputer(true);

    setManualIssueType(false);
    setManualPriority(false);
    setManualDescription(false);

    const selectedPC = computers.find(
      (pc) => getComputerId(pc) === String(selectedId)
    );

    if (selectedPC) {
      setIssueType(getRecommendedIssueType(selectedPC));
      setPriority(getRecommendedPriority(selectedPC));
      setDescription(generateIssueDescription(selectedPC));
    } else {
      setIssueType("Other");
      setPriority("Low");
      setDescription("");
    }

    setMessage("");
    setError("");
  }

  // ================================================
  // SUBMIT ISSUE REPORT
  // ================================================

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!computerId) {
      setError("Please select a computer.");
      return;
    }

    if (!description.trim()) {
      setError("Please enter an issue description.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API}/api/issues`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          computer_id: computerId,
          reported_by:
            user?.full_name || user?.username || "Teacher",
          issue_type: issueType,
          priority,
          description: description.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to submit issue.");
      }

      setMessage("Issue reported successfully.");

      setManualComputer(false);
      setManualIssueType(false);
      setManualPriority(false);
      setManualDescription(false);

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to submit issue.");
    } finally {
      setSubmitting(false);
    }
  }

  // ================================================
  // UPDATE ISSUE STATUS
  // Technician/Admin
  // ================================================

  async function handleIssueStatusChange(issueId, status) {
    try {
      setUpdatingIssueId(issueId);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API}/api/issues/${issueId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not update issue status."
        );
      }

      setMessage(`Issue #${issueId} updated to ${status}.`);

      await loadData();
    } catch (err) {
      setError(err.message || "Could not update issue status.");
    } finally {
      setUpdatingIssueId(null);
    }
  }

  // ================================================
  // SUMMARY COUNTS
  // ================================================

  const openCount = reports.filter(
    (report) => String(report.status || "Open").toLowerCase() === "open"
  ).length;

  const inProgressCount = reports.filter(
    (report) =>
      String(report.status || "").toLowerCase() === "in progress"
  ).length;

  const resolvedCount = reports.filter(
    (report) =>
      String(report.status || "").toLowerCase() === "resolved"
  ).length;

  const criticalCount = reports.filter(
    (report) =>
      String(report.priority || "").toLowerCase() === "critical"
  ).length;

  // ================================================
  // FILTER REPORTS
  // ================================================

  const filteredReports = reports.filter((report) => {
    const search = searchTerm.trim().toLowerCase();

    const pc = computers.find(
      (item) =>
        getComputerId(item) === String(report.computer_id)
    );

    const computerName =
      getComputerName(pc) === "Unknown computer"
        ? String(report.computer_id || "")
        : getComputerName(pc);

    const searchableText = [
      report.computer_id,
      computerName,
      report.issue_type,
      report.priority,
      report.reported_by,
      report.description,
      report.status,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !search || searchableText.includes(search);

    const currentStatus = String(report.status || "Open").toLowerCase();
    const matchesStatus =
      statusFilter === "All" ||
      currentStatus === statusFilter.toLowerCase();

    const matchesPriority =
      priorityFilter === "All" ||
      String(report.priority || "").toLowerCase() ===
        priorityFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // ================================================
  // UI
  // ================================================

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">LABORATORY SUPPORT</p>
          <h1>Issue Reports</h1>
          <p>
            Identify computer problems, track their progress,
            and manage laboratory support issues.
          </p>
        </div>
      </div>

      {/* GLOBAL FEEDBACK */}
      {message && (
        <div className="success-message" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="login-error" role="alert">
          {error}
        </div>
      )}


{/* =========================================================
    ISSUE SUMMARY CARDS
========================================================= */}

<div className="issue-summary-grid">

  {/* TOTAL ISSUES */}
  <div
    className="card issue-summary-card"
    style={{
      background: "rgba(39, 217, 208, 0.05)",
      border: "1px solid rgba(39, 217, 208, 0.30)",
      borderRadius: "12px",
      padding: "20px",
    }}
  >
    <div className="issue-summary-label">TOTAL ISSUES</div>

    <div
      className="issue-summary-value"
      style={{ color: "var(--cyan)", marginTop: "8px" }}
    >
      {reports.length}
    </div>

    <div className="issue-summary-caption">
      All reported issues
    </div>
  </div>

  {/* OPEN ISSUES */}
  <div
    className="card issue-summary-card"
    style={{
      background:
        openCount === 0
          ? "rgba(50, 213, 131, 0.06)"
          : openCount <= 2
          ? "rgba(245, 185, 66, 0.07)"
          : "rgba(255, 92, 92, 0.07)",

      border:
        openCount === 0
          ? "1px solid rgba(50, 213, 131, 0.30)"
          : openCount <= 2
          ? "1px solid rgba(245, 185, 66, 0.35)"
          : "1px solid rgba(255, 92, 92, 0.35)",

      borderRadius: "12px",
      padding: "20px",
    }}
  >
    <div className="issue-summary-label">OPEN ISSUES</div>

    <div
      className="issue-summary-value"
      style={{
        color:
          openCount === 0
            ? "var(--green)"
            : openCount <= 2
            ? "var(--yellow)"
            : "var(--red)",
        marginTop: "8px",
      }}
    >
      {openCount}
    </div>

    <div className="issue-summary-caption">
      Awaiting attention
    </div>
  </div>

  {/* IN PROGRESS ISSUES */}
  <div
    className="card issue-summary-card"
    style={{
      background:
        inProgressCount === 0
          ? "rgba(50, 213, 131, 0.06)"
          : inProgressCount <= 2
          ? "rgba(245, 185, 66, 0.07)"
          : "rgba(255, 92, 92, 0.07)",

      border:
        inProgressCount === 0
          ? "1px solid rgba(50, 213, 131, 0.30)"
          : inProgressCount <= 2
          ? "1px solid rgba(245, 185, 66, 0.35)"
          : "1px solid rgba(255, 92, 92, 0.35)",

      borderRadius: "12px",
      padding: "20px",
    }}
  >
    <div className="issue-summary-label">IN PROGRESS</div>

    <div
      className="issue-summary-value"
      style={{
        color:
          inProgressCount === 0
            ? "var(--green)"
            : inProgressCount <= 2
            ? "var(--yellow)"
            : "var(--red)",
        marginTop: "8px",
      }}
    >
      {inProgressCount}
    </div>

    <div className="issue-summary-caption">
      Currently being handled
    </div>
  </div>

  {/* RESOLVED ISSUES */}
  <div
    className="card issue-summary-card"
    style={{
      background: "rgba(50, 213, 131, 0.06)",
      border: "1px solid rgba(50, 213, 131, 0.30)",
      borderRadius: "12px",
      padding: "20px",
    }}
  >
    <div className="issue-summary-label">RESOLVED</div>

    <div
      className="issue-summary-value"
      style={{ color: "var(--green)", marginTop: "8px" }}
    >
      {resolvedCount}
    </div>

    <div className="issue-summary-caption">
      Successfully addressed
    </div>
  </div>

  {/* CRITICAL PRIORITY */}
  <div
    className="card issue-summary-card"
    style={{
      background:
        criticalCount === 0
          ? "rgba(50, 213, 131, 0.06)"
          : criticalCount <= 2
          ? "rgba(245, 185, 66, 0.07)"
          : "rgba(255, 92, 92, 0.07)",

      border:
        criticalCount === 0
          ? "1px solid rgba(50, 213, 131, 0.30)"
          : criticalCount <= 2
          ? "1px solid rgba(245, 185, 66, 0.35)"
          : "1px solid rgba(255, 92, 92, 0.35)",

      borderRadius: "12px",
      padding: "20px",
    }}
  >
    <div className="issue-summary-label">CRITICAL PRIORITY</div>

    <div
      className="issue-summary-value"
      style={{
        color:
          criticalCount === 0
            ? "var(--green)"
            : criticalCount <= 2
            ? "var(--yellow)"
            : "var(--red)",
        marginTop: "8px",
      }}
    >
      {criticalCount}
    </div>

    <div className="issue-summary-caption">
      Requires close attention
    </div>
  </div>

</div>


      {/* REPORT FORM */}
      {canSubmit && (
        <div className="card issue-form-card">
          <div className="card-header">
            <div>
              <h2>Report an Issue</h2>
              <p>
                Recommendations are based on the selected computer's
                monitoring data.
              </p>
            </div>
          </div>

          <form className="issue-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="login-field">
                <label htmlFor="issue-computer">Computer</label>
                <select
                  id="issue-computer"
                  value={computerId}
                  onChange={(e) => handleComputerChange(e.target.value)}
                  required
                >
                  <option value="">Select computer</option>
                  {computers.map((pc) => (
                    <option
                      key={getComputerId(pc)}
                      value={getComputerId(pc)}
                    >
                      {getComputerName(pc)}
                    </option>
                  ))}
                </select>
                <small>
                  {manualComputer
                    ? "Computer selected manually"
                    : "Automatically selected based on monitoring concerns"}
                </small>
              </div>

              <div className="login-field">
                <label htmlFor="issue-type">Issue Type</label>
                <select
                  id="issue-type"
                  value={issueType}
                  onChange={(e) => {
                    setIssueType(e.target.value);
                    setManualIssueType(true);
                  }}
                >
                  <option value="Hardware">Hardware</option>
                  <option value="Software">Software</option>
                  <option value="Network">Network</option>
                  <option value="Performance">Performance</option>
                  <option value="Other">Other</option>
                </select>
                <small>
                  Automatically recommended; you can change it.
                </small>
              </div>

              <div className="login-field">
                <label htmlFor="issue-priority">Priority</label>
                <select
                  id="issue-priority"
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value);
                    setManualPriority(true);
                  }}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
                <small>
                  Based on detected thresholds and health score.
                </small>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="issue-description">Issue Description</label>
              <textarea
                id="issue-description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setManualDescription(true);
                }}
                placeholder="Select a computer to generate an issue description."
                rows={5}
                required
              />
              <small>
                The description includes detected readings and
                recommended checks. You can edit it before submitting.
              </small>
            </div>

            <button
              type="submit"
              className="primary-button"
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Report Issue"}
            </button>
          </form>
        </div>
      )}

      {/* ISSUE LIST */}
      <div className="card issue-list-card">
        <div className="card-header">
          <div>
            <h2>Submitted Issues</h2>
            <p>
              Search, filter, and track reported laboratory problems.
              {canUpdateStatus
                ? " You can update each issue's status below."
                : ""}
            </p>
          </div>

          <span className="issue-count">
            {filteredReports.length} of {reports.length} Issues
          </span>
        </div>

        {/* SEARCH AND FILTERS */}
        <div className="issue-filters">
          <div className="login-field issue-search-field">
            <label htmlFor="issue-search">Search Issues</label>
            <input
              id="issue-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search computer, issue, reporter..."
            />
          </div>

          <div className="login-field">
            <label htmlFor="issue-status-filter">Status</label>
            <select
              id="issue-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div className="login-field">
            <label htmlFor="issue-priority-filter">Priority</label>
            <select
              id="issue-priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("All");
              setPriorityFilter("All");
            }}
          >
            Clear Filters
          </button>
        </div>

        {loading ? (
          <div className="empty-state">Loading issues...</div>
        ) : reports.length === 0 ? (
          <div className="empty-state">
            No issues have been reported.
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="empty-state">
            No issues match your search or selected filters.
          </div>
        ) : (
          <div className="issue-table-wrapper">
            <table className="issue-table">
              <thead>
                <tr>
                  <th>Computer</th>
                  <th>Issue</th>
                  <th>Priority</th>
                  <th>Reported By</th>
                  <th>Status</th>
                  <th>Date &amp; Time (IST)</th>
                </tr>
              </thead>

              <tbody>
                {filteredReports.map((report) => {
                  const pc = computers.find(
                    (item) =>
                      getComputerId(item) === String(report.computer_id)
                  );

                  const computerName =
                    getComputerName(pc) === "Unknown computer"
                      ? report.computer_id
                      : getComputerName(pc);

                  const currentStatus = report.status || "Open";
                  const isUpdating = updatingIssueId === report.id;

                  return (
                    <tr key={report.id}>
                      <td>{computerName || "—"}</td>

                      <td>
                        <strong>{report.issue_type || "Other"}</strong>
                        <span className="issue-description">
                          {report.description || "No description provided."}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`priority ${String(
                            report.priority || "Medium"
                          ).toLowerCase()}`}
                        >
                          {report.priority || "Medium"}
                        </span>
                      </td>

                      <td>{report.reported_by || "—"}</td>

                      <td>
                        {canUpdateStatus ? (
                          <select
                            aria-label={`Update status for issue ${report.id}`}
                            className={`issue-status-select status ${normalizeStatusClass(
                              currentStatus
                            )}`}
                            value={currentStatus}
                            disabled={isUpdating}
                            onChange={(e) =>
                              handleIssueStatusChange(
                                report.id,
                                e.target.value
                              )
                            }
                          >
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        ) : (
                          <span
                            className={`status ${normalizeStatusClass(
                              currentStatus
                            )}`}
                          >
                            {currentStatus}
                          </span>
                        )}

                        {isUpdating && (
                          <small className="issue-updating-text">
                            Updating...
                          </small>
                        )}
                      </td>

                      <td>{formatDateTime(report.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default IssueReports;
