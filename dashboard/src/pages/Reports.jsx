
import React, {
  useEffect,
  useMemo,
  useState
} from "react";

const API_BASE = "http://127.0.0.1:8000";

function Reports({ monitoringMode = "real" }) {
  const normalizedMode =
    String(monitoringMode).trim().toLowerCase() === "simulator"
      ? "simulator"
      : "real";

  const [reportType, setReportType] =
    useState("Lab Health Report");

  const [period, setPeriod] =
    useState("Last 7 Days");

  const [computers, setComputers] =
    useState([]);

  const [alerts, setAlerts] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [generated, setGenerated] =
    useState(false);

  const [generating, setGenerating] =
    useState(false);

  const [reports, setReports] =
    useState([]);

  const [selectedReport, setSelectedReport] =
    useState(null);

  /*
    Match the backend convention:
    simulated computer IDs start with SIM-PC-.
  */
  const matchesMode = (computerId, mode = normalizedMode) => {
    if (!computerId) return false;

    const isSimulated = String(computerId)
      .startsWith("SIM-PC-");

    return mode === "simulator"
      ? isSimulated
      : !isSimulated;
  };

  /*
    Load computer and alert data.
    Refresh when the selected monitoring mode changes.
  */


  const loadArchivedReports = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/reports/archive`);

    if (!response.ok) {
      throw new Error(`Failed to load reports: ${response.status}`);
    }

    const result = await response.json();

    const archivedReports = Array.isArray(result)
      ? result
      : result.reports ?? result.archive ?? [];

    const currentMode =
      String(monitoringMode).trim().toLowerCase() === "simulator"
        ? "simulator"
        : "real";

    const filteredReports = archivedReports.filter((report) => {
      const reportMode = String(report.mode ?? "real")
        .trim()
        .toLowerCase();

      return reportMode === currentMode;
    });

    setReports(filteredReports);
  } catch (error) {
    console.error("Error loading archived reports:", error);
  }
};

useEffect(() => {
  loadArchivedReports();
}, [monitoringMode]);

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      try {
        const [
          computersResponse,
          alertsResponse
        ] = await Promise.all([
          fetch(`${API_BASE}/api/computers`),
          fetch(`${API_BASE}/api/alerts`)
        ]);

        if (
          !computersResponse.ok ||
          !alertsResponse.ok
        ) {
          throw new Error(
            "Unable to load report data."
          );
        }

        const [
          computersData,
          alertsData
        ] = await Promise.all([
          computersResponse.json(),
          alertsResponse.json()
        ]);

        if (mounted) {
          setComputers(
            Array.isArray(computersData)
              ? computersData
              : []
          );

          setAlerts(
            Array.isArray(alertsData)
              ? alertsData
              : []
          );

          setError("");
        }
      } catch (err) {
        console.error(
          "Reports data error:",
          err
        );

        if (mounted) {
          setError(
            "Unable to connect to SmartLab AI."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    setLoading(true);
    loadData();

    const interval = setInterval(
      loadData,
      5000
    );

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  /*
    Filter overview data using the selected mode.
  */
  const modeComputers = useMemo(
    () =>
      computers.filter((computer) =>
        matchesMode(
          computer.computer_id ??
          computer.id ??
          computer.hostname
        )
      ),
    [computers, normalizedMode]
  );

  const modeAlerts = useMemo(
    () =>
      alerts.filter((alert) =>
        matchesMode(
          alert.computer_id ??
          alert.computerId
        )
      ),
    [alerts, normalizedMode]
  );

  const monitoredComputers =
    modeComputers.length;

  const healthScores = modeComputers
    .map((computer) =>
      Number(computer.last_health_score)
    )
    .filter((score) =>
      Number.isFinite(score)
    );

  const labHealth =
    healthScores.length > 0
      ? Math.round(
          healthScores.reduce(
            (sum, score) => sum + score,
            0
          ) / healthScores.length
        )
      : 0;

  const alertsDetected = modeAlerts.length;
  const aiPredictions = modeAlerts.length;

  const healthClass =
    labHealth >= 80
      ? "green"
      : labHealth >= 60
      ? "yellow"
      : "red";

  const healthColor =
    labHealth >= 80
      ? "var(--green)"
      : labHealth >= 60
      ? "var(--yellow)"
      : "var(--red)";

  const alertClass =
    alertsDetected === 0
      ? "green"
      : alertsDetected <= 5
      ? "yellow"
      : "red";

  const alertColor =
    alertsDetected === 0
      ? "var(--green)"
      : alertsDetected <= 5
      ? "var(--yellow)"
      : "var(--red)";

  /*
    Build the PDF endpoint URL.
  */
  const getPdfUrl = (name, reportPeriod, mode) =>
    `${API_BASE}/api/reports/${encodeURIComponent(
      name
    )}/pdf?period=${encodeURIComponent(
      reportPeriod
    )}&mode=${encodeURIComponent(mode)}`;

  /*
    Generate and download the PDF.
  */
  
const handleGenerate = async () => {
  if (generating) return;

  setGenerating(true);
  setGenerated(false);
  setError("");

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    60000
  );

  try {
    const pdfUrl = getPdfUrl(
      reportType,
      period,
      normalizedMode
    );

    const response = await fetch(pdfUrl, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `PDF generation failed (${response.status}).`;

      try {
        const result = await response.json();
        if (result.detail) message = result.detail;
      } catch {
        // The server returned a non-JSON error.
      }

      throw new Error(message);
    }

    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.includes("application/pdf")) {
      throw new Error(
        "The server response is not a PDF. Check the backend logs."
      );
    }

    const blob = await response.blob();

    if (blob.size === 0) {
      throw new Error("The generated PDF is empty.");
    }

    // Download the generated PDF.
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download =
      `${reportType.replace(/\s+/g, "_")}_` +
      `${period.replace(/\s+/g, "_")}_` +
      `${normalizedMode}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 10000);

    // Refresh the persistent archive from FastAPI.
    const archiveResponse = await fetch(
      `${API_BASE}/api/reports/archive`
    );

    if (!archiveResponse.ok) {
      throw new Error(
        "PDF downloaded, but the report archive could not be refreshed."
      );
    }

    const archiveData = await archiveResponse.json();
    await loadArchivedReports();

    const matchingReport = Array.isArray(archiveData)
      ? archiveData.find(
          (item) =>
            item.name === reportType &&
            item.period === period &&
            item.mode === normalizedMode
        )
      : null;

    if (matchingReport) {
      setReports((previous) => [
        matchingReport,
        ...previous.filter(
          (item) => item.id !== matchingReport.id
        ),
      ]);
    }

    setGenerated(true);

    setTimeout(() => {
      setGenerated(false);
    }, 2500);

  } catch (err) {
    console.error("PDF generation error:", err);

    setError(
      err.name === "AbortError"
        ? "PDF generation timed out. Check the FastAPI terminal."
        : err.message ||
          "Unable to generate the PDF report."
    );

  } finally {
    clearTimeout(timeoutId);
    setGenerating(false);
  }
};

  /*
    View a PDF using the mode stored with the report.
  */
  
const handleViewPDF = async (report) => {
  let objectUrl = null;

  try {
    setError("");

    if (!report.filename) {
      throw new Error(
        "The archived report does not contain a PDF filename."
      );
    }

    // Open the EXISTING PDF instead of generating another one.
    const response = await fetch(
      `${API_BASE}/api/reports/archive/${encodeURIComponent(
        report.filename
      )}`
    );

    if (!response.ok) {
      let message = "Unable to open the saved PDF report.";

      try {
        const data = await response.json();
        if (data?.detail) message = data.detail;
      } catch {
        // The response was not JSON.
      }

      throw new Error(message);
    }

    const blob = await response.blob();

    if (!blob.size) {
      throw new Error("The saved PDF is empty.");
    }

    objectUrl = URL.createObjectURL(blob);

    const newWindow = window.open(objectUrl, "_blank");

    if (!newWindow) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;

      throw new Error(
        "The PDF window was blocked. Allow pop-ups and try again."
      );
    }

    setTimeout(() => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, 60000);
  } catch (err) {
    console.error("PDF view error:", err);

    setError(
      err.message || "Unable to open the PDF report."
    );
  }
};


  const handleViewReport = (report) => {
    setSelectedReport(report);
  };

  const handleCloseReport = () => {
    setSelectedReport(null);
  };

  const displayedReports = useMemo(
    () => reports,
    [reports]
  );

  return (
    <main className="page-content">
      <p className="eyebrow">
        ANALYTICS &amp; REPORTING
      </p>

      <h1>Reports</h1>

      <p className="welcome-text">
        Generate and review detailed reports on laboratory
        performance, resources, alerts, and AI predictions.
      </p>

      {error && (
        <div className="reports-error">
          {error}
        </div>
      )}

      <div className="metrics-grid reports-metrics">
        <div className={`metric-card ${healthClass}`}>
          <div className="metric-title">
            LAB HEALTH
          </div>

          <div
            className="metric-value"
            style={{ color: healthColor }}
          >
            {loading ? "—" : `${labHealth}%`}
          </div>

          <div className="metric-subtitle">
            Overall laboratory health
          </div>
        </div>

        <div className="metric-card cyan">
          <div className="metric-title">
            COMPUTERS MONITORED
          </div>

          <div
            className="metric-value"
            style={{ color: "var(--cyan)" }}
          >
            {loading ? "—" : monitoredComputers}
          </div>

          <div className="metric-subtitle">
            Systems in {normalizedMode} mode
          </div>
        </div>

        <div className={`metric-card ${alertClass}`}>
          <div className="metric-title">
            ALERTS DETECTED
          </div>

          <div
            className="metric-value"
            style={{ color: alertColor }}
          >
            {loading ? "—" : alertsDetected}
          </div>

          <div className="metric-subtitle">
            Alerts in {normalizedMode} mode
          </div>
        </div>

        <div className="metric-card blue">
          <div className="metric-title">
            AI PREDICTIONS
          </div>

          <div
            className="metric-value"
            style={{ color: "var(--blue)" }}
          >
            {loading ? "—" : aiPredictions}
          </div>

          <div className="metric-subtitle">
            AI monitoring events recorded
          </div>
        </div>
      </div>

      <section className="panel reports-generator">
        <div className="panel-header reports-panel-header">
          <div>
            <div className="panel-label">
              REPORT GENERATOR
            </div>

            <h2>Generate New Report</h2>
          </div>
        </div>

        <div className="reports-generator-body">
          <div className="report-field">
            <label>REPORT TYPE</label>

            <select
              value={reportType}
              onChange={(e) =>
                setReportType(e.target.value)
              }
            >
              <option>Lab Health Report</option>
              <option>Resource Utilization Report</option>
              <option>System Alerts Report</option>
              <option>Predictive Maintenance Report</option>
              <option>Complete SmartLab Report</option>
            </select>
          </div>

          <div className="report-field">
            <label>REPORT PERIOD</label>

            <select
              value={period}
              onChange={(e) =>
                setPeriod(e.target.value)
              }
            >
              <option>Last 24 Hours</option>
              <option>Last 7 Days</option>
              <option>Last 30 Days</option>
              <option>Last 3 Months</option>
            </select>
          </div>

          <button
            className={`generate-report-button ${
              generated ? "generated" : ""
            }`}
            onClick={handleGenerate}
            type="button"
            disabled={generating}
          >
            {generating
              ? "Generating PDF..."
              : generated
              ? "PDF Downloaded ✓"
              : "Generate Report"}
          </button>
        </div>

        <div className="report-selection">
          <span>MODE</span>
          <strong>{normalizedMode.toUpperCase()}</strong>
          <span>GENERATING</span>
          <strong>{reportType}</strong>
          <span>FOR</span>
          <strong>{period}</strong>
        </div>
      </section>

      <section className="panel reports-archive">
        <div className="panel-header reports-panel-header">
          <div>
            <div className="panel-label">
              REPORT ARCHIVE
            </div>

            <h2>Recent Reports</h2>
          </div>

          <div className="reports-count">
            {displayedReports.length} reports
          </div>
        </div>

        {displayedReports.length === 0 ? (
          <div className="reports-empty">
            <div className="reports-empty-icon">
              ▣
            </div>

            <strong>
              No reports generated yet
            </strong>

            <span>
              Select a report type and period above,
              then generate your first report.
            </span>
          </div>
        ) : (
          <div className="reports-table-wrapper">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>REPORT</th>
                  <th>TYPE</th>
                  <th>MODE</th>
                  <th>PERIOD</th>
                  <th>GENERATED</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {displayedReports.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <div className="report-name">
                        {report.name}
                      </div>

                      <div className="report-id">
                        {report.id}
                      </div>
                    </td>

                    <td>
                      <span className="report-type">
                        {report.type}
                      </span>
                    </td>

                    <td>
                      {(report.mode || normalizedMode).toUpperCase()}
                    </td>

                    <td>{report.period}</td>

                    <td>{report.generated}</td>

                    <td>
                      <span className="report-status">
                        {report.status}
                      </span>
                    </td>

                    <td>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px"
                        }}
                      >
                        <button
                          className="report-view-button"
                          type="button"
                          onClick={() =>
                            handleViewPDF(report)
                          }
                        >
                          View PDF
                        </button>

                        <button
                          className="report-view-button"
                          type="button"
                          onClick={() =>
                            handleViewReport(report)
                          }
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedReport && (
        <div
          className="report-modal-overlay"
          onClick={handleCloseReport}
        >
          <div
            className="report-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="report-modal-header">
              <div>
                <div className="panel-label">
                  REPORT DETAILS
                </div>

                <h2>{selectedReport.name}</h2>
              </div>

            </div>

            <div className="report-detail-grid">
              <div>
                <span>REPORT ID</span>
                <strong>{selectedReport.id}</strong>
              </div>

              <div>
                <span>TYPE</span>
                <strong>{selectedReport.type}</strong>
              </div>

              <div>
                <span>MODE</span>
                <strong>
                  {(selectedReport.mode || normalizedMode).toUpperCase()}
                </strong>
              </div>

              <div>
                <span>PERIOD</span>
                <strong>{selectedReport.period}</strong>
              </div>

              <div>
                <span>STATUS</span>
                <strong className="report-ready">
                  {selectedReport.status}
                </strong>
              </div>
            </div>

            <div className="report-snapshot">
              <div className="panel-label">
                DATA SNAPSHOT AT GENERATION
              </div>

              <div className="report-snapshot-grid">
                <div>
                  <span>LAB HEALTH</span>
                  <strong>
                    {selectedReport.data.labHealth}%
                  </strong>
                </div>

                <div>
                  <span>COMPUTERS</span>
                  <strong>
                    {selectedReport.data.monitoredComputers}
                  </strong>
                </div>

                <div>
                  <span>ALERTS</span>
                  <strong>
                    {selectedReport.data.alertsDetected}
                  </strong>
                </div>

                <div>
                  <span>AI EVENTS</span>
                  <strong>
                    {selectedReport.data.aiPredictions}
                  </strong>
                </div>
              </div>
            </div>

            <div className="report-generated-info">
              Generated on{" "}
              <strong>{selectedReport.generated}</strong>
            </div>

            
<div className="report-modal-actions">
  <button
    className="generate-report-button"
    type="button"
    onClick={() => handleViewPDF(selectedReport)}
  >
    Open PDF
  </button>

  <button
    className="report-close-button"
    type="button"
    onClick={handleCloseReport}
  >
    Close Report
  </button>
</div>

          </div>
        </div>
      )}
    </main>
  );
}

export default Reports;