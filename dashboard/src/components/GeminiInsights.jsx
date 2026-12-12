import React, { useEffect, useState } from "react";
import { getGeminiExplanation } from "../services/gemini";

const styles = {
  card: {
    background: "#0d2133",
    border: "1px solid #183a52",
    borderRadius: "16px",
    marginBottom: "24px",
    overflow: "hidden",
    color: "#f5f7fa",
  },
  header: {
    padding: "20px 22px",
    borderBottom: "1px solid #183a52",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "14px",
  },
  body: {
    padding: "22px",
  },
  muted: {
    color: "#9bb0c3",
    lineHeight: 1.65,
    fontSize: "14px",
  },
  button: {
    background: "#27d9d0",
    color: "#071421",
    border: "none",
    borderRadius: "9px",
    padding: "11px 16px",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: "13px",
  },
  section: {
    background: "#10283d",
    border: "1px solid #183a52",
    borderRadius: "12px",
    padding: "17px",
    minWidth: 0,
  },
  sectionTitle: {
    fontSize: "15px",
    fontWeight: 700,
    margin: "0 0 12px",
    color: "#f5f7fa",
  },
  list: {
    paddingLeft: "20px",
    margin: 0,
    color: "#c8d6e5",
    fontSize: "13px",
    lineHeight: 1.8,
  },
};

function firstDefined(object, keys, fallback) {
  for (const key of keys) {
    const value = object?.[key];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return fallback;
}

function toPercent(value) {
  if (typeof value === "string") {
    value = Number(value.replace("%", "").trim());
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, Math.min(100, number))
    : 0;
}

function formatStatus(value) {
  return String(value ?? "UNKNOWN").replaceAll("_", " ").toUpperCase();
}

function Metric({ label, value }) {
  return (
    <div style={styles.section}>
      <div style={{ ...styles.muted, marginBottom: "8px" }}>{label}</div>
      <div style={{ fontSize: "25px", fontWeight: 750 }}>
        {value.toFixed(1)}%
      </div>
      <div
        style={{
          height: "6px",
          background: "#071421",
          borderRadius: "20px",
          marginTop: "12px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${value}%`,
            background: value >= 85 ? "#ff5c5c" : value >= 70 ? "#f5b942" : "#27d9d0",
            borderRadius: "20px",
            transition: "width 0.3s ease",
          }}
        />
      </div>
    </div>
  );
}

function TextList({ title, items }) {
  return (
    <section style={styles.section}>
      <h3 style={styles.sectionTitle}>{title}</h3>

      {Array.isArray(items) && items.length > 0 ? (
        <ul style={styles.list}>
          {items.map((item, index) => (
            <li key={`${title}-${index}`} style={{ marginBottom: "5px" }}>
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p style={styles.muted}>No items were returned.</p>
      )}
    </section>
  );
}

/**
 * Props:
 * computer - the selected computer object from SmartLab AI
 * analysis - the existing ML/backend analysis object, if available
 *
 * Gemini explains the supplied measurements. It does not calculate or
 * overwrite the existing ML risk classification.
 */
export default function GeminiInsights({
  computer,
  analysis,
  onResult,
}) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const computerId = firstDefined(
    computer,
    ["computer_id", "id", "pc_id", "hostname", "name"],
    "Unknown PC"
  );

  const computerName = firstDefined(
    computer,
    ["computer_name", "hostname", "name", "computer", "pc_name"],
    String(computerId)
  );

  const cpuUsage = toPercent(
    firstDefined(
      computer,
      ["cpu_usage", "cpu_percent", "cpu", "cpu_percentage"],
      0
    )
  );

  const ramUsage = toPercent(
    firstDefined(
      computer,
      ["ram_usage", "memory_usage", "ram_percent", "memory_percent", "ram"],
      0
    )
  );

  const diskUsage = toPercent(
    firstDefined(
      computer,
      ["disk_usage", "disk_percent", "disk_percentage"],
      0
    )
  );

  const healthScore = toPercent(
    firstDefined(
      analysis,
      ["health_score", "health", "lab_health_score"],
      firstDefined(computer, ["health_score", "health"], 100)
    )
  );

  const riskLevel = firstDefined(
    analysis,
    ["risk_level", "risk", "risk_status", "prediction"],
    firstDefined(computer, ["risk_level", "risk", "risk_status"], "UNKNOWN")
  );

  const status = firstDefined(
    computer,
    ["status", "computer_status", "connection_status"],
    "UNKNOWN"
  );

  const existingPrediction = firstDefined(
    analysis,
    ["prediction_text", "predicted_issue", "prediction", "message"],
    ""
  );

  const existingRecommendation = firstDefined(
    analysis,
    ["recommended_action", "recommendation", "recommended_action_text", "action"],
    ""
  );

  useEffect(() => {
  setResult(null);
  setError("");
  setLastUpdated("");
  onResult?.(null);
}, [computerId]);

  function setGeminiInsightsResult(data) {
  setResult(data);
}
  
  async function handleGenerate() {
    if (!computer) {
      setError("Select a computer before generating a Gemini analysis.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = {
        computer_id: String(computerId),
        computer_name: String(computerName),
        cpu_usage: cpuUsage,
        ram_usage: ramUsage,
        disk_usage: diskUsage,
        health_score: healthScore,
        risk_level: String(riskLevel),
        status: String(status),
        uptime: String(
          firstDefined(computer, ["uptime", "uptime_text"], "Unknown")
        ),
        network_activity: String(
          firstDefined(
            computer,
            ["network_activity", "network_usage", "network_status"],
            "Unknown"
          )
        ),
        installed_software: Array.isArray(computer.installed_software)
          ? computer.installed_software.slice(0, 30).map(String)
          : [],
        existing_prediction: String(existingPrediction || ""),
        existing_recommendation: String(existingRecommendation || ""),
      };

      const data = await getGeminiExplanation(payload);

      setResult(data);
setGeminiInsightsResult(data);
onResult?.(data);
setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(
        err?.message ||
          "Unable to generate Gemini analysis. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <div>
          <div
            style={{
              color: "#27d9d0",
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "1.4px",
              marginBottom: "7px",
            }}
          >
            GENERATIVE AI
          </div>

          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 750 }}>
            Gemini AI Insights
          </h2>

          <p style={{ ...styles.muted, margin: "7px 0 0" }}>
            Explanations and maintenance guidance for {computerName}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || !computer}
          style={{
            ...styles.button,
            opacity: loading || !computer ? 0.65 : 1,
            cursor: loading || !computer ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Analyzing..." : result ? "Refresh AI Analysis" : "Generate AI Analysis"}
        </button>
      </div>

      <div style={styles.body}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "14px",
            marginBottom: "22px",
          }}
        >
          <Metric label="CPU Usage" value={cpuUsage} />
          <Metric label="RAM Usage" value={ramUsage} />
          <Metric label="Disk Usage" value={diskUsage} />
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "22px",
          }}
        >
          <span
            style={{
              ...styles.muted,
              padding: "8px 12px",
              background: "#10283d",
              borderRadius: "8px",
            }}
          >
            Computer: <strong>{computerName}</strong>
          </span>

          <span
            style={{
              ...styles.muted,
              padding: "8px 12px",
              background: "#10283d",
              borderRadius: "8px",
            }}
          >
            Existing risk: <strong>{formatStatus(riskLevel)}</strong>
          </span>

          <span
            style={{
              ...styles.muted,
              padding: "8px 12px",
              background: "#10283d",
              borderRadius: "8px",
            }}
          >
            Status: <strong>{formatStatus(status)}</strong>
          </span>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: "14px 16px",
              marginBottom: "20px",
              borderRadius: "10px",
              border: "1px solid #7f343c",
              background: "#351b27",
              color: "#ffb5bc",
              lineHeight: 1.6,
              fontSize: "13px",
            }}
          >
            <strong>Gemini analysis unavailable</strong>
            <div style={{ marginTop: "5px" }}>{error}</div>
            <div style={{ marginTop: "8px" }}>
              Your existing SmartLab monitoring and risk prediction should
              continue independently.
            </div>
          </div>
        )}

        {!result && !error && !loading && (
          <div
            style={{
              padding: "22px",
              borderRadius: "12px",
              background: "#10283d",
              border: "1px dashed #28506b",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "16px", fontWeight: 700 }}>
              Ready to analyze {computerName}
            </div>
            <p style={{ ...styles.muted, marginBottom: 0 }}>
              Generate an explanation of the current measurements, possible
              causes, maintenance actions, and prevention tips.
            </p>
          </div>
        )}

        {loading && (
          <div
            role="status"
            style={{
              padding: "22px",
              textAlign: "center",
              color: "#27d9d0",
              background: "#10283d",
              borderRadius: "12px",
              lineHeight: 1.7,
            }}
          >
            Gemini is analyzing the supplied computer metrics...
            <div style={styles.muted}>
              This may take a few seconds. Do not close the page.
            </div>
          </div>
        )}

        {result && (
          <>
            <section
              style={{
                ...styles.section,
                marginBottom: "16px",
                borderColor: "#23646a",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "1px",
                  color: "#27d9d0",
                  marginBottom: "10px",
                }}
              >
                GEMINI EXPLANATION
              </div>

              <p style={{ margin: 0, lineHeight: 1.8, fontSize: "14px" }}>
                {result.explanation}
              </p>
            </section>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: "16px",
                marginBottom: "16px",
              }}
            >
              <TextList
                title="Possible Causes"
                items={result.possible_causes}
              />
              <TextList
                title="Recommended Actions"
                items={result.recommended_actions}
              />
            </div>

            <TextList
              title="Prevention Tips"
              items={result.prevention_tips}
            />

            <div
              style={{
                ...styles.muted,
                marginTop: "16px",
                fontSize: "12px",
              }}
            >
              Generated by Gemini
              {lastUpdated ? ` at ${lastUpdated}` : ""}. Recommendations are
              advisory; verify them against the actual lab computer before
              taking action. The existing SmartLab risk classification is not
              changed by this analysis.
            </div>
          </>
        )}
      </div>

      <style>
        {`
          @media (max-width: 600px) {
            .gemini-insights-placeholder {
              padding: 14px;
            }
          }
        `}
      </style>
    </div>
  );
}