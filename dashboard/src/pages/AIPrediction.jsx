
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getComputers,
  getComputerAnalysis,
} from "../services/api";

/* =========================================================
   SETTINGS
========================================================= */

const DEFAULT_SETTINGS = {
  refreshInterval: "5",
  cpuThreshold: "80",
  ramThreshold: "80",
  diskThreshold: "85",
  notifications: true,
  criticalAlerts: true,
  aiPredictions: true,
  realTimeMonitoring: true,
};

const SETTINGS_KEY = "smartlab_settings";
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const COLORS = {
  bg: "#071421",
  card: "#0d2133",
  inner: "#10283d",
  border: "#183a52",
  cyan: "#27d9d0",
  text: "#f5f7fa",
  muted: "#8fa6b8",
  green: "#32d583",
  yellow: "#f5c451",
  orange: "#ff9f43",
  red: "#ff4d5f",
};

/* =========================================================
   GENERAL HELPERS
========================================================= */

function getSavedSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);

    return saved
      ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function safeNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp(value, min = 0, max = 100) {
  return Math.min(Math.max(safeNumber(value), min), max);
}

function formatPercent(value) {
  return `${clamp(value).toFixed(1)}%`;
}

function formatScore(value) {
  return clamp(value).toFixed(1);
}

function firstValue(object, fields, fallback = undefined) {
  for (const field of fields) {
    const value = object?.[field];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return fallback;
}

function getComputerName(computer) {
  return (
    computer?.hostname ||
    computer?.host_name ||
    computer?.computer_name ||
    computer?.computer_id ||
    "Unknown PC"
  );
}

function normalizeStatus(status) {
  const value = String(status || "").trim().toLowerCase();

  if (["online", "healthy", "active"].includes(value)) return "ONLINE";
  if (["offline", "disconnected"].includes(value)) return "OFFLINE";
  if (["warning", "attention", "degraded"].includes(value)) return "WARNING";

  return String(status || "UNKNOWN").toUpperCase();
}

function normalizeRisk(value) {
  if (!value) return "";

  const risk = String(value).trim().toUpperCase();

  if (risk.includes("CRITICAL")) return "CRITICAL";
  if (risk.includes("HIGH")) return "HIGH";
  if (risk.includes("MEDIUM")) return "MEDIUM";
  if (risk.includes("LOW")) return "LOW";

  return "";
}

function riskRank(risk) {
  switch (normalizeRisk(risk)) {
    case "CRITICAL":
      return 4;
    case "HIGH":
      return 3;
    case "MEDIUM":
      return 2;
    case "LOW":
      return 1;
    default:
      return 0;
  }
}

function getRiskColor(risk) {
  switch (normalizeRisk(risk)) {
    case "CRITICAL":
      return COLORS.red;
    case "HIGH":
      return COLORS.orange;
    case "MEDIUM":
      return COLORS.yellow;
    case "LOW":
      return COLORS.green;
    default:
      return COLORS.muted;
  }
}

function getRiskBackground(risk) {
  switch (normalizeRisk(risk)) {
    case "CRITICAL":
      return "rgba(255,77,95,.12)";
    case "HIGH":
      return "rgba(255,159,67,.12)";
    case "MEDIUM":
      return "rgba(245,196,81,.12)";
    case "LOW":
      return "rgba(50,213,131,.12)";
    default:
      return "rgba(143,166,184,.10)";
  }
}

function getRiskIcon(risk) {
  switch (normalizeRisk(risk)) {
    case "CRITICAL":
      return "🚨";
    case "HIGH":
      return "⚠";
    case "MEDIUM":
      return "◉";
    case "LOW":
      return "✓";
    default:
      return "•";
  }
}

function getTimeAgo(date) {
  if (!date) return "Just now";

  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) return "Just now";

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000)
  );

  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) return `${minutes}m ago`;

  return `${Math.floor(minutes / 60)}h ago`;
}

/* =========================================================
   ANALYSIS HELPERS
========================================================= */

function findAnalysisObjects(response) {
  if (!response || typeof response !== "object") return [];

  return [
    response,
    response.current,
    response.prediction,
    response.prediction_result,
    response.predictionResult,
    response.ai_prediction,
    response.aiPrediction,
    response.analysis,
    response.result,
    response.data,
  ].filter((item) => item && typeof item === "object");
}

function extractRiskFromAnalysis(response) {
  const fields = [
    "risk",
    "risk_level",
    "riskLevel",
    "risk_category",
    "riskCategory",
    "priority",
    "severity",
    "alert_level",
    "alertLevel",
    "prediction_risk",
    "predictionRisk",
  ];

  for (const object of findAnalysisObjects(response)) {
    for (const field of fields) {
      const risk = normalizeRisk(object[field]);
      if (risk) return risk;
    }
  }

  return "";
}

function extractHealthFromAnalysis(response) {
  const fields = [
    "health_score",
    "healthScore",
    "health",
    "ashi",
    "ASHI",
    "health_index",
    "healthIndex",
  ];

  for (const object of findAnalysisObjects(response)) {
    for (const field of fields) {
      const value = object[field];

      if (
        value !== undefined &&
        value !== null &&
        value !== "" &&
        Number.isFinite(Number(value))
      ) {
        return clamp(value);
      }
    }
  }

  return null;
}

function extractRecommendedAction(response) {
  const fields = [
    "recommendedAction",
    "recommended_action",
    "action",
    "next_action",
    "recommendation",
    "maintenance_action",
    "maintenanceAction",
    "suggested_action",
    "suggestedAction",
  ];

  for (const object of findAnalysisObjects(response)) {
    for (const field of fields) {
      const value = object[field];

      if (value && String(value).trim()) {
        return String(value).trim();
      }
    }
  }

  return "";
}

function calculateFallbackRisk(computer, settings) {
  if (!computer) {
    return { risk: "LOW", health: 100, score: 0 };
  }

  const cpu = clamp(
    firstValue(computer, [
      "cpu_usage",
      "cpu",
      "cpu_percent",
      "cpu_utilization",
    ], 0)
  );

  const ram = clamp(
    firstValue(computer, [
      "ram_usage",
      "ram",
      "ram_percent",
      "memory_usage",
      "memory_percent",
    ], 0)
  );

  const disk = clamp(
    firstValue(computer, [
      "disk_usage",
      "disk",
      "disk_percent",
    ], 0)
  );

  const existingHealth = Number(
    firstValue(computer, [
      "health_score",
      "healthScore",
      "health",
      "ashi",
      "ASHI",
    ], NaN)
  );

  let health = existingHealth;

  if (!Number.isFinite(health)) {
    const cpuPenalty = Math.max(
      0,
      cpu - safeNumber(settings?.cpuThreshold, 80)
    );

    const ramPenalty = Math.max(
      0,
      ram - safeNumber(settings?.ramThreshold, 80)
    );

    const diskPenalty = Math.max(
      0,
      disk - safeNumber(settings?.diskThreshold, 85)
    );

    health = clamp(
      100 - cpuPenalty * 1.5 - ramPenalty * 1.2 - diskPenalty
    );
  }

  health = clamp(health);

  if (normalizeStatus(computer.status) === "OFFLINE" || health < 40) {
    return { risk: "CRITICAL", health, score: 100 - health };
  }

  if (health < 60) {
    return { risk: "HIGH", health, score: 100 - health };
  }

  if (health < 80) {
    return { risk: "MEDIUM", health, score: 100 - health };
  }

  return { risk: "LOW", health, score: 100 - health };
}

function getComputerRiskInfo(computer, analysis, settings) {
  const fallback = calculateFallbackRisk(computer, settings);
  const analysisHealth = extractHealthFromAnalysis(analysis);

  return {
    risk: extractRiskFromAnalysis(analysis) || fallback.risk,
    health: analysisHealth ?? fallback.health,
    score: 100 - (analysisHealth ?? fallback.health),
  };
}

function sortComputersByRisk(list, analysisMap, settings) {
  return [...list].sort((a, b) => {
    const analysisA =
      analysisMap[String(a?.computer_id)] || null;

    const analysisB =
      analysisMap[String(b?.computer_id)] || null;

    const riskA = getComputerRiskInfo(a, analysisA, settings);
    const riskB = getComputerRiskInfo(b, analysisB, settings);

    // Highest severity first.
    const severityDifference =
      riskRank(riskB.risk) - riskRank(riskA.risk);

    if (severityDifference !== 0) {
      return severityDifference;
    }

    // Within the same risk category, lowest health comes first.
    if (riskA.health !== riskB.health) {
      return riskA.health - riskB.health;
    }

    // Stable ordering when risk and health are equal.
    return String(a?.computer_id ?? "").localeCompare(
      String(b?.computer_id ?? "")
    );
  });
}

async function fetchAllComputerAnalyses(computerList) {
  const results = await Promise.all(
    computerList.map(async (computer) => {
      const id = computer?.computer_id;

      if (id === undefined || id === null) {
        return null;
      }

      try {
        const result = await getComputerAnalysis(id);

        return {
          id: String(id),
          computer,
          analysis: result,
        };
      } catch (error) {
        console.error(
          `Failed to fetch analysis for ${getComputerName(computer)}:`,
          error
        );

        return null;
      }
    })
  );

  return results.filter(Boolean);
}

/* =========================================================
   DYNAMIC RECOMMENDATIONS
========================================================= */

function getDynamicRecommendedAction({
  risk,
  cpu,
  ram,
  disk,
  health,
  anomalyScore,
  predictedProblem,
  issue,
  computer,
  settings,
}) {
  const name = getComputerName(computer);

  const cpuHigh =
    cpu >= safeNumber(settings?.cpuThreshold, 80);

  const ramHigh =
    ram >= safeNumber(settings?.ramThreshold, 80);

  const diskHigh =
    disk >= safeNumber(settings?.diskThreshold, 85);

  const normalizedRisk = normalizeRisk(risk);

  const detectedIssue =
    issue &&
    !/^no (major )?(anomaly|issue)/i.test(String(issue).trim());

  const prediction =
    predictedProblem &&
    !/^no immediate problem predicted/i.test(
      String(predictedProblem).trim()
    );

  if (normalizeStatus(computer?.status) === "OFFLINE") {
    return `Check the network connection and power status of ${name}.`;
  }

  if (cpuHigh) {
    return `Reduce CPU load on ${name} and inspect high-usage processes.`;
  }

  if (ramHigh) {
    return `Close unnecessary applications on ${name} and monitor RAM usage.`;
  }

  if (diskHigh) {
    return `Free up storage space on ${name} and review large or unnecessary files.`;
  }

  if (health < 40 || normalizedRisk === "CRITICAL") {
    return `Immediate attention is required for ${name}. Investigate the detected condition and take corrective action.`;
  }

  if (
    (Number.isFinite(anomalyScore) && anomalyScore < 0) ||
    detectedIssue
  ) {
    return `Investigate the detected anomaly on ${name} and monitor the system closely.`;
  }

  if (normalizedRisk === "HIGH") {
    return prediction
      ? `Inspect ${name} because AI predicts ${predictedProblem}.`
      : `Perform a prompt inspection of ${name} and continue close monitoring.`;
  }

  if (health < 60 || normalizedRisk === "MEDIUM") {
    return prediction
      ? `Monitor ${name} closely because AI predicts ${predictedProblem}.`
      : `Review ${name}'s current metrics and continue close monitoring.`;
  }

  return prediction
    ? `Continue monitoring ${name} because AI predicts ${predictedProblem}.`
    : `Continue routine monitoring of ${name}. No immediate action is required.`;
}

function getDynamicReason({
  cpu,
  ram,
  disk,
  health,
  anomalyScore,
  risk,
  settings,
}) {
  const reasons = [];

  if (cpu >= safeNumber(settings?.cpuThreshold, 80)) {
    reasons.push(`CPU is ${formatPercent(cpu)}, above its threshold`);
  }

  if (ram >= safeNumber(settings?.ramThreshold, 80)) {
    reasons.push(`RAM is ${formatPercent(ram)}, above its threshold`);
  }

  if (disk >= safeNumber(settings?.diskThreshold, 85)) {
    reasons.push(`disk usage is ${formatPercent(disk)}, above its threshold`);
  }

  if (health < 60) {
    reasons.push(`the health score is ${formatScore(health)}`);
  }

  if (Number.isFinite(anomalyScore) && anomalyScore < 0) {
    reasons.push(`the anomaly score is ${anomalyScore.toFixed(3)}`);
  }

  if (reasons.length) {
    return `The recommendation is based on ${reasons.join(", ")}. Current ML risk is ${normalizeRisk(risk) || "LOW"}.`;
  }

  return `The recommendation is based on the latest CPU, RAM, disk, health and ML risk values. Current risk is ${normalizeRisk(risk) || "LOW"}.`;
}

/* =========================================================
   SMALL UI HELPERS
========================================================= */

function Panel({ children, style = {} }) {
  return (
    <section
      className="panel"
      style={{
        background: COLORS.card,
        border: `1px solid ${COLORS.border}`,
        borderRadius: "12px",
        marginBottom: "24px",
        minWidth: 0,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </section>
  );
}

function PanelHeader({ children, style = {} }) {
  return (
    <div
      style={{
        padding: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "14px",
        borderBottom: `1px solid ${COLORS.border}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function PanelTitle({ children, style = {} }) {
  return (
    <h2
      style={{
        color: COLORS.text,
        fontSize: "17px",
        fontWeight: 800,
        lineHeight: 1.4,
        margin: 0,
        ...style,
      }}
    >
      {children}
    </h2>
  );
}

function MetricCard({ label, value, threshold }) {
  const exceeds = value >= safeNumber(threshold, 80);

  return (
    <div className="ai-metric-card">
      <div className="ai-metric-heading">
        <span>{label}</span>
        <strong style={{ color: exceeds ? COLORS.orange : COLORS.text }}>
          {formatPercent(value)}
        </strong>
      </div>

      <div className="ai-progress-track">
        <div
          className="ai-progress-fill"
          style={{
            width: `${clamp(value)}%`,
            background: exceeds ? COLORS.orange : COLORS.cyan,
          }}
        />
      </div>

      {threshold !== undefined && (
        <div className="ai-threshold">
          Threshold: {threshold}%
        </div>
      )}
    </div>
  );
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

function AIPrediction({ selectedPC }) {
  const [computers, setComputers] = useState([]);
  const [analysisMap, setAnalysisMap] = useState({});
  const [computerToAnalyze, setComputerToAnalyze] = useState(
    selectedPC || null
  );
  const [analysis, setAnalysis] = useState(null);

  const [loadingComputers, setLoadingComputers] = useState(true);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [settings, setSettings] = useState(getSavedSettings);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [secondsSinceUpdate, setSecondsSinceUpdate] = useState(0);
  const [alertHistory, setAlertHistory] = useState([]);
  const [userSelectedComputer, setUserSelectedComputer] = useState(false);

  const [geminiInsights, setGeminiInsights] = useState(null);
  const [geminiContext, setGeminiContext] = useState(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState("");

  /*
   * Refs let asynchronous requests check the latest selection.
   * This prevents a late response from Computer A overwriting
   * the current view for Computer B.
   */
  const selectedIdRef = useRef(null);
  const analysisMapRef = useRef({});
  const requestSequenceRef = useRef(0);
  const inFlightRef = useRef(new Set());
  const currentComputerRef = useRef(null);

  selectedIdRef.current = computerToAnalyze?.computer_id ?? null;
  analysisMapRef.current = analysisMap;
  currentComputerRef.current = computerToAnalyze;

  /* =======================================================
     SETTINGS
  ======================================================= */

  useEffect(() => {
    function handleSettingsChanged(event) {
      setSettings({
        ...DEFAULT_SETTINGS,
        ...(event?.detail || getSavedSettings()),
      });
    }

    window.addEventListener(
      "smartlab-settings-changed",
      handleSettingsChanged
    );

    return () => {
      window.removeEventListener(
        "smartlab-settings-changed",
        handleSettingsChanged
      );
    };
  }, []);

  /* =======================================================
     LOAD COMPUTER LIST

     IMPORTANT:
     This function does NOT fetch every computer's AI analysis
     and does NOT switch to the highest-risk computer on each
     refresh. It preserves the current selection.
  ======================================================= */

  const loadComputers = useCallback(async () => {
    try {
      const response = await getComputers();

      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.computers)
        ? response.computers
        : Array.isArray(response?.data)
        ? response.data
        : [];

      setComputers(list);

      if (!list.length) {
        setComputerToAnalyze(null);
        setAnalysis(null);
        setAnalysisMap({});
        setGeminiInsights(null);
        setGeminiContext(null);
        setGeminiError("");
        return;
      }

      const selectedId =
        selectedIdRef.current || selectedPC?.computer_id;

      const currentSelection = selectedId
        ? list.find(
            (pc) =>
              String(pc.computer_id) === String(selectedId)
          )
        : null;

      if (currentSelection) {
        // Update the selected computer's latest basic metrics.
        // Do not change which computer is selected.
        setComputerToAnalyze(currentSelection);
        return;
      }

      if (selectedPC?.computer_id) {
        const externalSelection = list.find(
          (pc) =>
            String(pc.computer_id) ===
            String(selectedPC.computer_id)
        );

        if (externalSelection) {
          setComputerToAnalyze(externalSelection);
          return;
        }
      }

      // Choose a default only when no existing selection is available.
      const sorted = sortComputersByRisk(
        list,
        analysisMapRef.current,
        settings
      );

      setComputerToAnalyze(sorted[0] || null);
    } catch (err) {
      console.error("Error loading computers:", err);
      setError(
        err?.message || "Unable to load computers from SmartLab."
      );
    } finally {
      setLoadingComputers(false);
    }
  }, [selectedPC?.computer_id, settings]);

  /* =======================================================
   INITIAL LOAD

   Fetch every computer's latest analysis before choosing
   the default PC.
======================================================= */

const initialLoadRef = useRef(false);

useEffect(() => {
  if (initialLoadRef.current) return;

  initialLoadRef.current = true;
  let cancelled = false;

  async function initialize() {
    try {
      const response = await getComputers();

      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.computers)
        ? response.computers
        : Array.isArray(response?.data)
        ? response.data
        : [];

      if (cancelled) return;

      setComputers(list);
      setLoadingComputers(false);

      if (!list.length) {
        setComputerToAnalyze(null);
        setAnalysis(null);
        setAnalysisMap({});
        return;
      }

      // Respect a computer explicitly supplied by the parent.
      if (selectedPC?.computer_id != null) {
        const externalPC = list.find(
          (pc) =>
            String(pc.computer_id) ===
            String(selectedPC.computer_id)
        );

        if (externalPC) {
          setComputerToAnalyze(externalPC);
        }
      }

      // Fetch fresh analyses for every PC.
      const results = await fetchAllComputerAnalyses(list);

      if (cancelled) return;

      const freshMap = {};

      results.forEach(({ id, analysis }) => {
        freshMap[id] = analysis;
      });

      setAnalysisMap(freshMap);
      analysisMapRef.current = freshMap;

      // If a parent supplied a valid PC, preserve that selection.
      const externalSelection = selectedPC?.computer_id != null
        ? list.find(
            (pc) =>
              String(pc.computer_id) ===
              String(selectedPC.computer_id)
          )
        : null;

      const selected = externalSelection ||
        sortComputersByRisk(list, freshMap, settings)[0];

      if (!selected) return;

      setComputerToAnalyze(selected);

      const selectedAnalysis =
        freshMap[String(selected.computer_id)] || null;

      setAnalysis(selectedAnalysis);
      setLastUpdated(new Date());
      setSecondsSinceUpdate(0);
    } catch (err) {
      if (!cancelled) {
        console.error("Initial SmartLab load failed:", err);
        setError(err?.message || "Unable to load SmartLab data.");
      }
    } finally {
      if (!cancelled) {
        setLoadingComputers(false);
      }
    }
  }

  initialize();

  return () => {
    cancelled = true;
  };
  // Initial loading should run once for this mounted page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

  /* =======================================================
     EXTERNAL COMPUTER SELECTION
  ======================================================= */

  useEffect(() => {
    if (!selectedPC?.computer_id) return;

    setUserSelectedComputer(false);
    setComputerToAnalyze(selectedPC);
  }, [selectedPC?.computer_id]);

  /* =======================================================
     MANUAL COMPUTER SELECTION
  ======================================================= */

  const handleComputerSelection = (computerId) => {
    const selected = computers.find(
      (pc) => String(pc?.computer_id) === String(computerId)
    );

    if (!selected) return;

    setUserSelectedComputer(true);
    setComputerToAnalyze(selected);
    setAnalysis(analysisMapRef.current[computerId] || null);

    // Gemini insights from the previous PC must not be reused.
    setGeminiInsights(null);
    setGeminiContext(null);
    setGeminiError("");
    setError("");
  };

  /* =======================================================
     LOAD SELECTED COMPUTER ANALYSIS

     Only one request per computer can run at a time.
     Outdated responses are discarded.
  ======================================================= */

  const loadAnalysis = useCallback(async (showLoader = false) => {
    const computerId = selectedIdRef.current;

    if (!computerId) {
      setAnalysis(null);
      return;
    }

    const idKey = String(computerId);

    // Avoid overlapping requests for the same PC.
    if (inFlightRef.current.has(idKey)) return;

    inFlightRef.current.add(idKey);

    const requestId = ++requestSequenceRef.current;

    try {
      if (showLoader) setLoadingAnalysis(true);

      const response = await getComputerAnalysis(computerId);

      // Ignore a response if a newer request has started or
      // the user has selected a different computer.
      if (
        requestId !== requestSequenceRef.current ||
        String(selectedIdRef.current) !== idKey
      ) {
        return;
      }

      setAnalysis(response);

      setAnalysisMap((previous) => ({
        ...previous,
        [computerId]: response,
      }));

      const now = new Date();
      setLastUpdated(now);
      setSecondsSinceUpdate(0);
      setError("");

      const actualRisk = extractRiskFromAnalysis(response);
      const current = response?.current || response || {};

      if (
        settings.notifications &&
        (actualRisk === "CRITICAL" ||
          (settings.criticalAlerts && actualRisk === "HIGH"))
      ) {
        setAlertHistory((previous) => {
          // Avoid adding the same PC/risk repeatedly every few seconds.
          const duplicate = previous.some(
            (item) =>
              String(item.computerId) === idKey &&
              item.risk === actualRisk &&
              now.getTime() - new Date(item.time).getTime() < 30000
          );

          if (duplicate) return previous;

          const next = [
            {
              id: `${idKey}-${now.getTime()}`,
              computerId,
              computerName: getComputerName(
                currentComputerRef.current
              ),
              risk: actualRisk,
              time: now,
              message:
                extractRecommendedAction(response) ||
                current.issue ||
                current.detected_issue ||
                `AI detected a ${actualRisk.toLowerCase()}-risk condition requiring attention.`,
            },
            ...previous,
          ];

          return next.slice(0, 10);
        });
      }
    } catch (err) {
      if (
        String(selectedIdRef.current) === idKey
      ) {
        console.error("Error loading computer analysis:", err);
        setError(
          err?.message || "Unable to update the selected computer's analysis."
        );
      }
    } finally {
      inFlightRef.current.delete(idKey);

      if (String(selectedIdRef.current) === idKey) {
        setLoadingAnalysis(false);
      }
    }
  }, [settings]);

  /* Load analysis when the selected computer changes. */
  useEffect(() => {
    if (!computerToAnalyze?.computer_id) {
      setAnalysis(null);
      return;
    }

    const cached = analysisMapRef.current[
      computerToAnalyze.computer_id
    ];

    if (cached) {
      setAnalysis(cached);
    }

    loadAnalysis(!cached);
  }, [computerToAnalyze?.computer_id, loadAnalysis]);

  /* =======================================================
     REAL-TIME MONITORING

     Computer list and selected-PC analysis refresh separately.
  ======================================================= */

  useEffect(() => {
    if (!settings.realTimeMonitoring) return undefined;

    const seconds = Math.max(
      1,
      safeNumber(settings.refreshInterval, 5)
    );

    const interval = setInterval(() => {
      loadComputers();
    }, seconds * 1000);

    return () => clearInterval(interval);
  }, [
    settings.realTimeMonitoring,
    settings.refreshInterval,
    loadComputers,
  ]);

  useEffect(() => {
    if (
      !settings.realTimeMonitoring ||
      !computerToAnalyze?.computer_id
    ) {
      return undefined;
    }

    const seconds = Math.max(
      1,
      safeNumber(settings.refreshInterval, 5)
    );

    const interval = setInterval(() => {
      loadAnalysis(false);
    }, seconds * 1000);

    return () => clearInterval(interval);
  }, [
    settings.realTimeMonitoring,
    settings.refreshInterval,
    computerToAnalyze?.computer_id,
    loadAnalysis,
  ]);

  /* =======================================================
     UPDATE TIME DISPLAY
  ======================================================= */

  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastUpdated) {
        setSecondsSinceUpdate(0);
        return;
      }

      setSecondsSinceUpdate(
        Math.max(
          0,
          Math.floor((Date.now() - lastUpdated.getTime()) / 1000)
        )
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [lastUpdated]);

  /* =======================================================
   MANUAL REFRESH

   Refresh all computers and all their analyses, then select
   the highest-risk PC based on the newly fetched results.
======================================================= */

const handleManualRefresh = async () => {
  setManualRefreshing(true);
  setError("");

  // Invalidate older selected-PC analysis requests.
  requestSequenceRef.current += 1;

  try {
    const response = await getComputers();

    const list = Array.isArray(response)
      ? response
      : Array.isArray(response?.computers)
      ? response.computers
      : Array.isArray(response?.data)
      ? response.data
      : [];

    setComputers(list);

    if (!list.length) {
      setComputerToAnalyze(null);
      setAnalysis(null);
      setAnalysisMap({});
      analysisMapRef.current = {};
      setGeminiInsights(null);
      setGeminiContext(null);
      setGeminiError("");
      return;
    }

    // Fetch the newest analysis for every computer.
    const results = await fetchAllComputerAnalyses(list);

    const freshMap = {};

    results.forEach(({ id, analysis }) => {
      freshMap[id] = analysis;
    });

    // Replace the cache rather than retaining old risk results.
    setAnalysisMap(freshMap);
    analysisMapRef.current = freshMap;

    // Rank using the fresh analysis returned by this refresh.
    const highestRiskPC = sortComputersByRisk(
      list,
      freshMap,
      settings
    )[0];

    if (!highestRiskPC) return;

    const selectedAnalysis =
      freshMap[String(highestRiskPC.computer_id)] || null;

    // Select the highest-risk PC and display its matching analysis.
    setUserSelectedComputer(false);
    setComputerToAnalyze(highestRiskPC);
    setAnalysis(selectedAnalysis);

    setGeminiInsights(null);
    setGeminiContext(null);
    setGeminiError("");

    setLastUpdated(new Date());
    setSecondsSinceUpdate(0);
  } catch (err) {
    console.error("Manual refresh failed:", err);
    setError(err?.message || "Unable to refresh SmartLab data.");
  } finally {
    setLoadingComputers(false);
    setLoadingAnalysis(false);
    setManualRefreshing(false);
  }
};

  /* =======================================================
     CURRENT COMPUTER AND ANALYSIS
  ======================================================= */

  const currentComputer = computerToAnalyze;
  const currentAnalysis = analysis?.current || analysis || {};

  const currentComputerName = getComputerName(currentComputer);

  const riskInfo = getComputerRiskInfo(
    currentComputer,
    analysis,
    settings
  );

  // The backend ML risk remains authoritative.
  // Gemini never changes the risk level.
  const risk = extractRiskFromAnalysis(analysis) || riskInfo.risk;

  const health = clamp(
    extractHealthFromAnalysis(analysis) ??
      currentComputer?.health_score ??
      currentComputer?.healthScore ??
      currentComputer?.health ??
      riskInfo.health
  );

  const cpu = clamp(
    firstValue(
      currentAnalysis,
      ["cpu_usage", "cpu", "cpu_percent", "cpu_utilization"],
      firstValue(
        currentComputer,
        ["cpu_usage", "cpu", "cpu_percent", "cpu_utilization"],
        0
      )
    )
  );

  const ram = clamp(
    firstValue(
      currentAnalysis,
      [
        "ram_usage",
        "ram",
        "ram_percent",
        "memory_usage",
        "memory_percent",
      ],
      firstValue(
        currentComputer,
        [
          "ram_usage",
          "ram",
          "ram_percent",
          "memory_usage",
          "memory_percent",
        ],
        0
      )
    )
  );

  const disk = clamp(
    firstValue(
      currentAnalysis,
      ["disk_usage", "disk", "disk_percent"],
      firstValue(
        currentComputer,
        ["disk_usage", "disk", "disk_percent"],
        0
      )
    )
  );

  const confidence = safeNumber(
    firstValue(
      currentAnalysis,
      ["confidence", "prediction_confidence", "model_confidence"],
      0
    )
  );

  const predictedProblem = firstValue(
    currentAnalysis,
    [
      "predictedProblem",
      "predicted_problem",
      "prediction",
      "predicted_issue",
      "problem",
    ],
    "No immediate problem predicted."
  );

  const issue = firstValue(
    currentAnalysis,
    ["issue", "detected_issue", "anomaly", "anomaly_description"],
    "No major anomaly detected."
  );

  const backendAction = extractRecommendedAction(analysis);

  const anomalyScore = safeNumber(
    firstValue(
      currentAnalysis,
      [
        "anomaly_score",
        "anomalyScore",
        "anomaly_result",
        "isolation_forest_score",
        "isolationForestScore",
      ],
      null
    ),
    NaN
  );

  const anomalyDetected = Boolean(
    firstValue(
      currentAnalysis,
      ["anomaly_detected", "anomalyDetected", "is_anomaly"],
      false
    )
  );

  const normalizedStatus = normalizeStatus(
    currentAnalysis?.status ?? currentComputer?.status
  );

  const dynamicAction = getDynamicRecommendedAction({
    risk,
    cpu,
    ram,
    disk,
    health,
    anomalyScore,
    predictedProblem,
    issue,
    computer: currentComputer,
    settings,
  });

  const dynamicReason = getDynamicReason({
    cpu,
    ram,
    disk,
    health,
    anomalyScore,
    risk,
    settings,
  });

  const backendReason = firstValue(
    currentAnalysis,
    ["reason", "explanation", "analysis_reason", "why"],
    ""
  );

  /* =======================================================
     CHECK WHETHER GEMINI INSIGHTS MATCH CURRENT METRICS
  ======================================================= */

  const geminiIsStale = Boolean(
    geminiContext &&
      (
        String(geminiContext.computerId) !==
          String(currentComputer?.computer_id) ||
        Math.abs(geminiContext.cpu - cpu) >= 0.5 ||
        Math.abs(geminiContext.ram - ram) >= 0.5 ||
        Math.abs(geminiContext.disk - disk) >= 0.5 ||
        Math.abs(geminiContext.health - health) >= 0.5 ||
        geminiContext.risk !== risk
      )
  );

  const geminiAction =
    !geminiIsStale &&
    Array.isArray(geminiInsights?.recommended_actions)
      ? geminiInsights.recommended_actions[0] || ""
      : "";

  const hasLiveCondition =
    cpu >= safeNumber(settings.cpuThreshold, 80) ||
    ram >= safeNumber(settings.ramThreshold, 80) ||
    disk >= safeNumber(settings.diskThreshold, 85) ||
    health < 60 ||
    (Number.isFinite(anomalyScore) && anomalyScore < 0) ||
    (
      issue &&
      !/^no (major )?(anomaly|issue)/i.test(String(issue).trim())
    ) ||
    (
      predictedProblem &&
      !/^no immediate problem predicted/i.test(
        String(predictedProblem).trim()
      )
    ) ||
    ["CRITICAL", "HIGH", "MEDIUM"].includes(normalizeRisk(risk));

  const recommendedAction =
    geminiAction ||
    (hasLiveCondition
      ? dynamicAction
      : backendAction || dynamicAction);

  const reason =
    (!geminiIsStale && geminiInsights?.explanation) ||
    backendReason ||
    dynamicReason;

  /* =======================================================
     GEMINI ANALYSIS

     Gemini explains a snapshot of the current metrics.
     It does not modify the backend ML risk classification.
  ======================================================= */

  const handleGeminiAnalysis = async () => {
    if (!currentComputer) {
      setGeminiError("Select a computer before generating Gemini analysis.");
      return;
    }

    const computerId = currentComputer.computer_id;

    const snapshot = {
      computerId,
      cpu,
      ram,
      disk,
      health,
      risk,
    };

    setGeminiLoading(true);
    setGeminiError("");
    setGeminiInsights(null);
    setGeminiContext(null);

    try {
      const installedSoftware = Array.isArray(
        currentComputer.installed_software
      )
        ? currentComputer.installed_software.slice(0, 30).map(String)
        : [];

      const payload = {
        computer_id: String(computerId || "Unknown PC"),
        computer_name: String(currentComputerName),
        cpu_usage: cpu,
        ram_usage: ram,
        disk_usage: disk,
        health_score: health,
        risk_level: String(risk || "UNKNOWN"),
        status: String(normalizedStatus || "UNKNOWN"),
        uptime: String(
          firstValue(
            currentComputer,
            ["uptime", "uptime_text"],
            "Unknown"
          )
        ),
        network_activity: String(
          firstValue(
            currentComputer,
            ["network_activity", "network_usage", "network_status"],
            "Unknown"
          )
        ),
        installed_software: installedSoftware,
        existing_prediction: String(predictedProblem || ""),
        existing_recommendation: String(
          backendAction || dynamicAction || ""
        ),
      };

      const response = await fetch(
        `${API_BASE_URL}/api/ai-explanation`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error("The backend returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            `Gemini request failed (${response.status}).`
        );
      }

      if (!data?.success || !data?.explanation) {
        throw new Error("Gemini returned an incomplete explanation.");
      }

      // Do not attach the result to a different computer if the
      // user changed their selection while Gemini was responding.
      if (
        String(selectedIdRef.current) !== String(computerId)
      ) {
        return;
      }

      setGeminiInsights(data);
      setGeminiContext(snapshot);
    } catch (err) {
      console.error("Gemini analysis error:", err);

      setGeminiError(
        err?.message ||
          "Gemini analysis failed. Check the backend, API key, and model access."
      );
    } finally {
      setGeminiLoading(false);
    }
  };

  /* =======================================================
     SORTED RISK OVERVIEW

     The overview updates independently. It never changes the
     computer selected in the main analysis.
  ======================================================= */

  const sortedComputers = useMemo(
    () => sortComputersByRisk(computers, analysisMap, settings),
    [computers, analysisMap, settings]
  );

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className="page-content ai-prediction-page">
      {/* PAGE HEADER */}
      <div className="ai-page-header">
        <div>
          <div className="ai-eyebrow">INTELLIGENT MONITORING</div>

          <h1 className="ai-page-title">AI &amp; Prediction</h1>

          <p className="ai-page-subtitle">
            AI-powered health analysis and predictive maintenance
            for SmartLab computers.
          </p>
        </div>

        <div className="ai-header-controls">
          <label className="ai-computer-select">
            <span>Computer</span>

            <select
              value={currentComputer?.computer_id || ""}
              onChange={(event) =>
                handleComputerSelection(event.target.value)
              }
              disabled={loadingComputers || computers.length === 0}
            >
              {sortedComputers.length === 0 ? (
                <option value="">No computers available</option>
              ) : (
                sortedComputers.map((pc) => {
                  const pcRisk = getComputerRiskInfo(
                    pc,
                    analysisMap[pc.computer_id],
                    settings
                  );

                  return (
                    <option
                      key={pc.computer_id}
                      value={pc.computer_id}
                    >
                      {getComputerName(pc)} — {pcRisk.risk}
                    </option>
                  );
                })
              )}
            </select>
          </label>

          <button
            type="button"
            className="ai-button ai-button-secondary"
            onClick={handleManualRefresh}
            disabled={manualRefreshing}
          >
            {manualRefreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* LIVE STATUS */}
      <div className="ai-live-status">
        <div className="ai-live-left">
          <span
            className="ai-live-dot"
            style={{
              background: settings.realTimeMonitoring
                ? COLORS.green
                : COLORS.muted,
              boxShadow: settings.realTimeMonitoring
                ? "0 0 10px rgba(50,213,131,.6)"
                : "none",
            }}
          />

          <strong>
            {settings.realTimeMonitoring
              ? "Real-Time Monitoring Active"
              : "Real-Time Monitoring Paused"}
          </strong>
        </div>

        <div className="ai-live-details">
          <span>
            Refresh:{" "}
            <strong>{settings.refreshInterval}s</strong>
          </span>

          <span>
            Updated:{" "}
            <strong>
              {lastUpdated
                ? `${secondsSinceUpdate}s ago`
                : "Waiting..."}
            </strong>
          </span>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="ai-error" role="alert">
          <strong>Unable to update AI analysis:</strong> {error}
        </div>
      )}

      {/* INITIAL LOADING */}
      {loadingComputers && !currentComputer && (
        <div className="ai-empty-state">
          <div className="ai-empty-icon">◌</div>
          <strong>Loading SmartLab computers...</strong>
          <p>Retrieving computer information.</p>
        </div>
      )}

      {/* NO COMPUTERS */}
      {!loadingComputers && !currentComputer && (
        <div className="ai-empty-state">
          <div className="ai-empty-icon">🖥</div>
          <h3>No computer available</h3>
          <p>
            SmartLab has not returned any computers for AI analysis.
          </p>
          <button
            type="button"
            className="ai-button ai-button-primary"
            onClick={handleManualRefresh}
          >
            Retry
          </button>
        </div>
      )}

      {currentComputer && (
        <>
          {/* RECOMMENDED ACTION */}
          <section
            className="ai-recommendation"
            style={{
              borderColor: `${getRiskColor(risk)}70`,
              background: `linear-gradient(135deg, ${getRiskBackground(
                risk
              )}, rgba(13,33,51,.96))`,
            }}
          >
            <div className="ai-recommendation-header">
              <div className="ai-recommendation-label">
                <span
                  className="ai-live-dot"
                  style={{ background: getRiskColor(risk) }}
                />
                AI RECOMMENDED ACTION
              </div>

              <div className="ai-selected-name">
                Selected Computer:{" "}
                <strong>{currentComputerName}</strong>
              </div>
            </div>

            <div className="ai-recommendation-body">
              <div>
                <div className="ai-section-eyebrow">
                  WHAT YOU SHOULD DO NOW
                </div>

                <div className="ai-action-text">
                  {loadingAnalysis
                    ? "Updating the selected computer's analysis..."
                    : recommendedAction}
                </div>

                {geminiAction && (
                  <div className="ai-gemini-enhanced">
                    ✦ Recommendation enhanced by Gemini
                  </div>
                )}

                <div className="ai-why-action">
                  <div className="ai-section-eyebrow">
                    WHY THIS ACTION?
                  </div>
                  <p>{reason}</p>
                </div>
              </div>

              <div
                className="ai-risk-box"
                style={{ borderColor: `${getRiskColor(risk)}60` }}
              >
                <div className="ai-risk-icon">
                  {getRiskIcon(risk)}
                </div>

                <div className="ai-section-eyebrow">
                  CURRENT ML RISK
                </div>

                <div
                  className="ai-risk-value"
                  style={{ color: getRiskColor(risk) }}
                >
                  {risk}
                </div>

                <div className="ai-health-label">Health Score</div>
                <strong className="ai-health-value">
                  {formatScore(health)}
                </strong>
              </div>
            </div>
          </section>

          {/* AI PREDICTION */}
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>AI Prediction</PanelTitle>
                <div className="ai-panel-subtitle">
                  Predictive intelligence for{" "}
                  <strong>{currentComputerName}</strong>
                </div>
              </div>

              {confidence > 0 && (
                <span className="ai-confidence">
                  Confidence {formatPercent(confidence)}
                </span>
              )}
            </PanelHeader>

            <div className="ai-two-column ai-panel-body">
              <div className="ai-info-card">
                <div className="ai-card-label">PREDICTED PROBLEM</div>
                <div className="ai-info-value">
                  {predictedProblem}
                </div>
              </div>

              <div className="ai-info-card">
                <div className="ai-card-label">CURRENT ISSUE</div>
                <div className="ai-info-value">{issue}</div>
              </div>
            </div>
          </Panel>

          {/* LIVE RESOURCE ANALYSIS */}
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Live Resource Analysis</PanelTitle>
                <div className="ai-panel-subtitle">
                  Current system resource utilization
                </div>
              </div>

              <span
                className="ai-status-pill"
                style={{
                  color:
                    normalizedStatus === "ONLINE"
                      ? COLORS.green
                      : normalizedStatus === "WARNING"
                      ? COLORS.orange
                      : COLORS.red,
                  background:
                    normalizedStatus === "ONLINE"
                      ? "rgba(50,213,131,.10)"
                      : "rgba(255,92,92,.10)",
                }}
              >
                {normalizedStatus}
              </span>
            </PanelHeader>

            <div className="ai-three-column ai-panel-body">
              <MetricCard
                label="CPU Usage"
                value={cpu}
                threshold={settings.cpuThreshold}
              />

              <MetricCard
                label="RAM Usage"
                value={ram}
                threshold={settings.ramThreshold}
              />

              <MetricCard
                label="Disk Usage"
                value={disk}
                threshold={settings.diskThreshold}
              />
            </div>
          </Panel>

          
{/* GEMINI INSIGHTS */}
<Panel
  style={{
    borderColor: "rgba(39,217,208,.35)",
    boxShadow: "0 10px 30px rgba(0,0,0,.12)",
  }}
>
  {/* Report header */}
  <div className="gemini-report-header">
    <div className="gemini-report-heading">
      <div className="gemini-icon-box">
        <span>✦</span>
      </div>

      <div className="gemini-report-title-wrap">
        <div className="ai-eyebrow">INTELLIGENT DIAGNOSTICS</div>
        <h2 className="gemini-report-title">Gemini AI Insights</h2>
        <p className="gemini-report-subtitle">
          System diagnosis and preventive maintenance
        </p>
      </div>
    </div>

    <div className="gemini-header-right">
      <span
        className={`gemini-status ${
          geminiLoading
            ? "is-loading"
            : geminiError
            ? "is-error"
            : geminiInsights && !geminiIsStale
            ? "is-ready"
            : geminiIsStale
            ? "is-stale"
            : "is-idle"
        }`}
      >
        <span className="gemini-status-dot" />
        {geminiLoading
          ? "Analyzing"
          : geminiError
          ? "Unavailable"
          : geminiInsights && !geminiIsStale
          ? "Report ready"
          : geminiIsStale
          ? "Update required"
          : "Awaiting analysis"}
      </span>

      <button
        type="button"
        className="ai-button ai-button-primary gemini-generate-button"
        onClick={handleGeminiAnalysis}
        disabled={geminiLoading || !currentComputer}
      >
        <span>{geminiLoading ? "◌" : "✦"}</span>
        {geminiLoading
          ? "Generating report..."
          : geminiInsights
          ? "Regenerate report"
          : "Generate report"}
      </button>
    </div>
  </div>

  <div className="ai-panel-body gemini-report-body">
    {/* Computer and risk summary */}
    <div className="gemini-context-bar">
      <div className="gemini-context-computer">
        <div className="gemini-context-icon">▣</div>
        <div>
          <span className="gemini-small-label">ANALYZING COMPUTER</span>
          <strong>{currentComputerName}</strong>
        </div>
      </div>

      <div className="gemini-context-divider" />

      <div className="gemini-context-risk">
        <span className="gemini-small-label">CURRENT ML RISK</span>
        <span
          className="gemini-risk-badge"
          style={{
            color: getRiskColor(risk),
            background: getRiskBackground(risk),
            borderColor: `${getRiskColor(risk)}55`,
          }}
        >
          <span>{getRiskIcon(risk)}</span>
          {risk}
        </span>
      </div>

      <div className="gemini-context-status">
        <span className="gemini-small-label">SYSTEM STATUS</span>
        <strong
          style={{
            color:
              normalizedStatus === "ONLINE"
                ? COLORS.green
                : normalizedStatus === "WARNING"
                ? COLORS.orange
                : COLORS.red,
          }}
        >
          ● {normalizedStatus}
        </strong>
      </div>
    </div>

    {/* Resource snapshot */}
    <div className="gemini-section-heading">
      <div>
        <h3>Resource snapshot</h3>
        <p>Current readings used for this diagnostic report</p>
      </div>
      <span className="gemini-live-label">
        <span /> LIVE METRICS
      </span>
    </div>

    <div className="gemini-metric-grid">
      {[
        {
          label: "CPU utilization",
          value: cpu,
          threshold: settings.cpuThreshold,
          icon: "◈",
        },
        {
          label: "Memory usage",
          value: ram,
          threshold: settings.ramThreshold,
          icon: "▤",
        },
        {
          label: "Disk utilization",
          value: disk,
          threshold: settings.diskThreshold,
          icon: "▥",
        },
      ].map((metric) => {
        const exceeds =
          metric.value >= safeNumber(metric.threshold, 80);

        return (
          <div className="gemini-metric-tile" key={metric.label}>
            <div className="gemini-metric-top">
              <span className="gemini-metric-icon">{metric.icon}</span>
              <span
                className={`gemini-metric-indicator ${
                  exceeds ? "metric-warning" : "metric-normal"
                }`}
              >
                {exceeds ? "Above threshold" : "Within threshold"}
              </span>
            </div>

            <span className="gemini-metric-label">
              {metric.label}
            </span>

            <div className="gemini-metric-value">
              {formatPercent(metric.value)}
            </div>

            <div className="gemini-metric-track">
              <div
                className="gemini-metric-fill"
                style={{
                  width: `${clamp(metric.value)}%`,
                  background: exceeds
                    ? COLORS.orange
                    : COLORS.cyan,
                }}
              />
              <span
                className="gemini-threshold-marker"
                style={{
                  left: `${clamp(metric.threshold)}%`,
                }}
              />
            </div>

            <span className="gemini-metric-foot">
              Configured threshold: {metric.threshold}%
            </span>
          </div>
        );
      })}
    </div>

    {/* Error state */}
    {geminiError && (
      <div className="gemini-message gemini-message-error" role="alert">
        <span className="gemini-message-icon">!</span>
        <div>
          <strong>Unable to generate the AI report</strong>
          <p>{geminiError}</p>
          <span>
            Your existing SmartLab monitoring and ML risk
            classification remain available.
          </span>
        </div>
      </div>
    )}

    {/* Initial state */}
    {!geminiInsights && !geminiLoading && !geminiError && (
      <div className="gemini-welcome">
        <div className="gemini-welcome-symbol">✦</div>
        <h3>Your computer health report is ready to generate</h3>
        <p>
          Gemini will explain the current system condition,
          identify possible causes, and suggest practical
          maintenance and prevention steps.
        </p>
        <button
          type="button"
          className="ai-button ai-button-primary"
          onClick={handleGeminiAnalysis}
          disabled={!currentComputer}
        >
          ✦ Analyze with Gemini
        </button>
      </div>
    )}

    {/* Loading state */}
    {geminiLoading && (
      <div className="gemini-loading-card" role="status">
        <div className="gemini-loading-orbit">
          <span>✦</span>
        </div>
        <div>
          <strong>Building your diagnostic report</strong>
          <p>
            Evaluating system metrics and preparing maintenance
            recommendations...
          </p>
        </div>
        <div className="gemini-loading-bar">
          <span />
        </div>
      </div>
    )}

    {/* Stale report warning */}
    {geminiInsights && geminiIsStale && (
      <div className="gemini-message gemini-message-warning" role="status">
        <span className="gemini-message-icon">↻</span>
        <div>
          <strong>This report is based on an older snapshot</strong>
          <p>
            The selected computer or its metrics have changed.
            Regenerate the report to receive guidance for the
            current readings.
          </p>
        </div>
      </div>
    )}

    {/* Generated report */}
    {geminiInsights && (
      <>
        {/* Executive summary */}
        <section className="gemini-summary-card">
          <div className="gemini-summary-top">
            <div className="gemini-summary-icon">✧</div>
            <div>
              <span className="gemini-small-label">
                AI DIAGNOSTIC REPORT
              </span>
              <h3>Executive Summary</h3>
            </div>
            <span className="gemini-summary-tag">GEMINI</span>
          </div>

          <p className="gemini-summary-text">
            {geminiInsights.explanation ||
              "No executive summary was returned."}
          </p>

          <div className="gemini-summary-footer">
            <span>Computer: {currentComputerName}</span>
            <span>ML classification: {risk}</span>
          </div>
        </section>

        {/* Insight groups */}
        <div className="gemini-section-heading gemini-findings-heading">
          <div>
            <h3>Diagnostic findings</h3>
            <p>Understand the condition and what to do next</p>
          </div>
          <span className="gemini-findings-count">
            {[
              geminiInsights.possible_causes,
              geminiInsights.recommended_actions,
              geminiInsights.prevention_tips,
            ].filter((items) => Array.isArray(items) && items.length > 0)
              .length}{" "}
            insight categories
          </span>
        </div>

        <div className="gemini-insight-grid">
          {[
            {
              key: "causes",
              number: "01",
              title: "Possible Causes",
              subtitle: "What may be contributing",
              icon: "⌕",
              items: geminiInsights.possible_causes,
              empty: "No possible causes were provided.",
            },
            {
              key: "actions",
              number: "02",
              title: "Recommended Actions",
              subtitle: "Suggested next steps",
              icon: "↗",
              items: geminiInsights.recommended_actions,
              empty: "No specific actions were provided.",
            },
            {
              key: "prevention",
              number: "03",
              title: "Prevention Tips",
              subtitle: "Reduce future issues",
              icon: "✓",
              items: geminiInsights.prevention_tips,
              empty: "No prevention tips were provided.",
            },
          ].map((group) => {
            const items = Array.isArray(group.items)
              ? group.items
              : group.items
              ? [group.items]
              : [];

            return (
              <section
                className={`gemini-insight-card gemini-${group.key}-card`}
                key={group.key}
              >
                <div className="gemini-insight-card-header">
                  <div className="gemini-insight-icon">
                    {group.icon}
                  </div>
                  <span className="gemini-insight-number">
                    {group.number}
                  </span>
                </div>

                <h3>{group.title}</h3>
                <p className="gemini-insight-subtitle">
                  {group.subtitle}
                </p>

                {items.length > 0 ? (
                  <ul className="gemini-insight-list">
                    {items.map((item, index) => (
                      <li key={`${group.key}-${index}`}>
                        <span className="gemini-list-marker">
                          {group.key === "actions"
                            ? index + 1
                            : "•"}
                        </span>
                        <span>{String(item)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="gemini-insight-empty">{group.empty}</p>
                )}
              </section>
            );
          })}
        </div>

        {/* Verification note */}
        <div className="gemini-verification-note">
          <span className="gemini-verification-icon">ⓘ</span>
          <div>
            <strong>Recommendation disclaimer</strong>
            <p>
              These insights are AI-generated suggestions based on
              the supplied snapshot. Verify the actual system
              condition before performing maintenance. Gemini does
              not modify SmartLab's existing ML risk classification.
            </p>
          </div>
        </div>
      </>
    )}
  </div>
</Panel>


          {/* AI EXPLANATION */}
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>AI Explanation</PanelTitle>
                <div className="ai-panel-subtitle">
                  Analysis for <strong>{currentComputerName}</strong>
                </div>
              </div>
            </PanelHeader>

            <div className="ai-panel-body">
              <div className="ai-gemini-explanation">
                <p>{reason}</p>
              </div>

              <div className="ai-tags">
                {anomalyDetected && (
                  <span className="ai-tag ai-tag-danger">
                    Anomaly Detected
                  </span>
                )}

                <span
                  className="ai-tag"
                  style={{
                    color: getRiskColor(risk),
                    background: getRiskBackground(risk),
                  }}
                >
                  {risk} Risk
                </span>

                {confidence > 0 && (
                  <span className="ai-tag ai-tag-cyan">
                    {formatPercent(confidence)} Confidence
                  </span>
                )}
              </div>
            </div>
          </Panel>

          {/* AI ACTION HISTORY */}
          {settings.notifications && (
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>AI Action History</PanelTitle>
                  <div className="ai-panel-subtitle">
                    Recent high-priority recommendations
                  </div>
                </div>

                <span className="ai-muted">
                  {alertHistory.length} events
                </span>
              </PanelHeader>

              <div className="ai-panel-body">
                {alertHistory.length === 0 ? (
                  <div className="ai-empty-state">
                    No high-priority AI actions recorded yet.
                  </div>
                ) : (
                  <div className="ai-history-list">
                    {alertHistory.map((alert) => (
                      <div
                        key={alert.id}
                        className="ai-history-row"
                      >
                        <strong>{alert.computerName}</strong>

                        <span
                          style={{ color: getRiskColor(alert.risk) }}
                        >
                          {alert.risk}
                        </span>

                        <span className="ai-history-message">
                          {alert.message}
                        </span>

                        <span className="ai-history-time">
                          {getTimeAgo(alert.time)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
          )}

          {/* COMPUTER RISK OVERVIEW */}
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Computer Risk Overview</PanelTitle>
                <div className="ai-panel-subtitle">
                  Ranked by available ML risk analysis and health.
                  Selecting a computer opens its analysis.
                </div>
              </div>
            </PanelHeader>

            <div className="ai-risk-grid">
              {sortedComputers.map((pc, index) => {
                const pcRisk = getComputerRiskInfo(
                  pc,
                  analysisMap[pc.computer_id],
                  settings
                );

                const selected =
                  String(pc.computer_id) ===
                  String(currentComputer?.computer_id);

                return (
                  <button
                    type="button"
                    key={pc.computer_id}
                    className="ai-risk-computer"
                    onClick={() =>
                      handleComputerSelection(pc.computer_id)
                    }
                    style={{
                      borderColor: selected
                        ? getRiskColor(pcRisk.risk)
                        : COLORS.border,
                      background: selected
                        ? getRiskBackground(pcRisk.risk)
                        : COLORS.inner,
                    }}
                  >
                    <div className="ai-risk-computer-top">
                      <div className="ai-risk-computer-name">
                        {index === 0 && (
                          <span className="ai-top-label">TOP</span>
                        )}
                        <strong>{getComputerName(pc)}</strong>
                      </div>

                      <span
                        style={{ color: getRiskColor(pcRisk.risk) }}
                      >
                        {pcRisk.risk}
                      </span>
                    </div>

                    <div className="ai-health-row">
                      <span>Health</span>
                      <strong>{formatScore(pcRisk.health)}</strong>
                    </div>

                    {selected && (
                      <div className="ai-selected-label">
                        ● CURRENTLY SELECTED
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* FOOTER */}
          <div className="ai-page-footer">
            <span>
              AI monitoring:{" "}
              <strong
                style={{
                  color: settings.aiPredictions
                    ? COLORS.green
                    : COLORS.muted,
                }}
              >
                {settings.aiPredictions ? "Enabled" : "Disabled"}
              </strong>
            </span>

            <span>
              Current computer:{" "}
              <strong>{currentComputerName}</strong>
            </span>

            <span>
              Risk:{" "}
              <strong style={{ color: getRiskColor(risk) }}>
                {risk}
              </strong>
            </span>
          </div>
        </>
      )}

      {/* =====================================================
          STYLES
      ===================================================== */}

      <style>{`
        .ai-prediction-page {
          box-sizing: border-box;
          color: ${COLORS.text};
          min-width: 0;
          padding-bottom: 10px;
        }

        .ai-prediction-page *,
        .ai-prediction-page *::before,
        .ai-prediction-page *::after {
          box-sizing: border-box;
        }

        .ai-prediction-page button,
        .ai-prediction-page select {
          font: inherit;
          max-width: 100%;
        }

        .ai-page-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 20px;
          margin-bottom: 24px;
        }

        .ai-eyebrow {
          color: ${COLORS.cyan};
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.4px;
          margin-bottom: 7px;
          text-transform: uppercase;
        }

        .ai-page-title {
          color: ${COLORS.text};
          font-size: 30px;
          font-weight: 800;
          line-height: 1.25;
          margin: 0;
        }

        .ai-page-subtitle {
          color: ${COLORS.muted};
          font-size: 13px;
          line-height: 1.7;
          margin: 8px 0 0;
          max-width: 650px;
        }

        .ai-header-controls {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
        }

        .ai-computer-select {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 10px;
          border: 1px solid ${COLORS.border};
          border-radius: 9px;
          background: ${COLORS.card};
          color: ${COLORS.muted};
          font-size: 12px;
          font-weight: 600;
        }

        .ai-computer-select select {
          min-width: 160px;
          max-width: 280px;
          padding: 8px 10px;
          color: ${COLORS.text};
          background: ${COLORS.inner};
          border: 1px solid #28506a;
          border-radius: 7px;
          outline: none;
        }

        .ai-button {
          display: inline-flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          border-radius: 9px;
          padding: 10px 15px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: opacity .2s ease, transform .2s ease;
        }

        .ai-button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .ai-button:not(:disabled):hover {
          transform: translateY(-1px);
        }

        .ai-button-primary {
          background: ${COLORS.cyan};
          color: ${COLORS.bg};
          border: 1px solid ${COLORS.cyan};
        }

        .ai-button-secondary {
          background: ${COLORS.card};
          color: ${COLORS.text};
          border: 1px solid ${COLORS.border};
        }

        .ai-prediction-page button:focus-visible,
        .ai-prediction-page select:focus-visible {
          outline: 2px solid ${COLORS.cyan};
          outline-offset: 3px;
        }

        .ai-live-status {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px 18px;
          padding: 12px 15px;
          margin-bottom: 22px;
          background: #0a1929;
          border: 1px solid ${COLORS.border};
          border-radius: 9px;
        }

        .ai-live-left {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 12px;
        }

        .ai-live-left strong {
          color: ${COLORS.text};
        }

        .ai-live-dot {
          display: inline-block;
          flex: 0 0 auto;
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }

        .ai-live-details {
          display: flex;
          flex-wrap: wrap;
          gap: 10px 18px;
          color: ${COLORS.muted};
          font-size: 11px;
        }

        .ai-live-details strong {
          color: ${COLORS.text};
        }

        .ai-error {
          padding: 14px 16px;
          margin-bottom: 22px;
          border-radius: 9px;
          border: 1px solid rgba(255,92,92,.35);
          background: rgba(255,92,92,.10);
          color: #ffaaaa;
          font-size: 13px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .ai-error p {
          margin: 6px 0 0;
        }

        .ai-empty-state {
          padding: 26px 20px;
          text-align: center;
          background: ${COLORS.inner};
          border: 1px solid ${COLORS.border};
          border-radius: 10px;
          color: ${COLORS.muted};
          font-size: 13px;
          line-height: 1.7;
        }

        .ai-empty-state strong {
          display: block;
          color: ${COLORS.text};
          font-size: 14px;
        }

        .ai-empty-state h3 {
          margin: 0 0 7px;
          color: ${COLORS.text};
        }

        .ai-empty-state p {
          margin: 7px 0 0;
        }

        .ai-empty-icon {
          font-size: 27px;
          margin-bottom: 10px;
        }

        .ai-recommendation {
          margin-bottom: 24px;
          border: 1px solid;
          border-radius: 13px;
          overflow: hidden;
          box-shadow: 0 8px 25px rgba(0,0,0,.12);
          min-width: 0;
        }

        .ai-recommendation-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 14px 20px;
          border-bottom: 1px solid rgba(255,255,255,.07);
        }

        .ai-recommendation-label {
          display: flex;
          align-items: center;
          gap: 10px;
          color: ${COLORS.cyan};
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .ai-selected-name {
          color: ${COLORS.muted};
          font-size: 11px;
        }

        .ai-selected-name strong {
          color: ${COLORS.text};
          margin-left: 4px;
        }

        .ai-recommendation-body {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 190px;
          gap: 22px;
          padding: 23px;
          align-items: stretch;
        }

        .ai-section-eyebrow {
          color: ${COLORS.muted};
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
          margin-bottom: 9px;
        }

        .ai-action-text {
          color: #fff;
          font-size: 21px;
          font-weight: 800;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ai-gemini-enhanced {
          margin-top: 9px;
          color: ${COLORS.cyan};
          font-size: 11px;
          font-weight: 700;
        }

        .ai-why-action {
          margin-top: 18px;
          padding-top: 15px;
          border-top: 1px solid rgba(255,255,255,.08);
        }

        .ai-why-action p {
          margin: 0;
          color: #b8c7d3;
          font-size: 15px;
          line-height: 1.8;
          overflow-wrap: anywhere;
        }

        .ai-risk-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 18px 12px;
          text-align: center;
          border: 1px solid;
          border-radius: 11px;
          background: rgba(7,20,33,.4);
        }

        .ai-risk-icon {
          font-size: 26px;
          margin-bottom: 8px;
        }

        .ai-risk-value {
          margin-top: 4px;
          font-size: 24px;
          font-weight: 900;
        }

        .ai-health-label {
          margin-top: 12px;
          color: ${COLORS.muted};
          font-size: 11px;
        }

        .ai-health-value {
          color: ${COLORS.text};
          font-size: 17px;
          margin-top: 3px;
        }

        .ai-panel-subtitle {
          margin-top: 5px;
          color: ${COLORS.muted};
          font-size: 11px;
          line-height: 1.6;
        }

        .ai-panel-subtitle strong {
          color: ${COLORS.text};
        }

        .ai-panel-body {
          padding: 20px;
        }

        .ai-two-column {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .ai-three-column {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }

        .ai-info-card,
        .ai-metric-card {
          min-width: 0;
          padding: 16px;
          border: 1px solid ${COLORS.border};
          border-radius: 10px;
          background: ${COLORS.inner};
        }

        .ai-card-label {
          color: ${COLORS.muted};
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .8px;
          margin-bottom: 8px;
        }

        .ai-info-value {
          color: ${COLORS.text};
          font-size: 13px;
          font-weight: 700;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .ai-confidence {
          padding: 7px 10px;
          border: 1px solid rgba(39,217,208,.2);
          border-radius: 7px;
          background: rgba(39,217,208,.08);
          color: ${COLORS.cyan};
          font-size: 11px;
          font-weight: 700;
        }

        .ai-status-pill {
          padding: 6px 10px;
          border-radius: 7px;
          font-size: 10px;
          font-weight: 800;
        }

        .ai-metric-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
          color: ${COLORS.muted};
          font-size: 11px;
          font-weight: 700;
        }

        .ai-metric-heading strong {
          flex: 0 0 auto;
          font-size: 13px;
        }

        .ai-progress-track {
          width: 100%;
          height: 7px;
          border-radius: 20px;
          background: ${COLORS.bg};
          overflow: hidden;
        }

        .ai-progress-fill {
          height: 100%;
          border-radius: 20px;
          transition: width .4s ease;
        }

        .ai-threshold {
          margin-top: 8px;
          color: #7690a3;
          font-size: 10px;
        }

        .ai-tags {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
          margin: 18px 0;
        }

        .ai-tag {
          padding: 8px 10px;
          border-radius: 7px;
          background: ${COLORS.inner};
          color: #b8c7d3;
          font-size: 11px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ai-tag strong {
          color: ${COLORS.text};
        }

        .ai-tag-danger {
          color: #ff8b8b;
          background: rgba(255,92,92,.1);
          border: 1px solid rgba(255,92,92,.2);
        }

        .ai-tag-cyan {
          color: ${COLORS.cyan};
          background: rgba(39,217,208,.08);
          border: 1px solid rgba(39,217,208,.15);
        }

        .ai-gemini-empty {
          border-style: dashed;
          border-color: #28506b;
        }

        .ai-gemini-explanation {
          padding: 18px;
          margin-bottom: 16px;
          border: 1px solid rgba(39,217,208,.2);
          border-radius: 10px;
          background: rgba(39,217,208,.04);
        }

        .ai-gemini-explanation p {
          margin: 0;
          color: ${COLORS.text};
          font-size: 15px;
          line-height: 1.9;
          overflow-wrap: anywhere;
        }

        .ai-gemini-groups {
          margin-bottom: 16px;
        }

        .ai-info-card h3 {
          margin: 0 0 12px;
          color: ${COLORS.text};
          font-size: 13px;
        }

        .ai-info-card ul {
          margin: 0;
          padding-left: 19px;
          color: #c8d6e5;
          font-size: 14px;
          line-height: 1.8;
        }

        .ai-info-card li {
          margin-bottom: 5px;
          overflow-wrap: anywhere;
        }

        .ai-muted {
          color: ${COLORS.muted};
          font-size: 11px;
        }

        .ai-disclaimer {
          margin: 14px 0 0;
          color: #7690a3;
          font-size: 10px;
          line-height: 1.8;
        }

        .ai-stale-warning {
          padding: 14px 16px;
          margin-bottom: 16px;
          border: 1px solid rgba(245,196,81,.35);
          border-radius: 9px;
          background: rgba(245,196,81,.08);
          color: #f7d889;
          font-size: 12px;
          line-height: 1.7;
        }

        .ai-stale-warning p {
          margin: 5px 0 0;
        }

        .ai-history-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        .ai-history-row {
          display: grid;
          grid-template-columns: 110px 80px minmax(0, 1fr) 65px;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          background: ${COLORS.inner};
          border: 1px solid ${COLORS.border};
          border-radius: 8px;
          font-size: 11px;
          min-width: 0;
        }

        .ai-history-row > strong {
          color: ${COLORS.text};
          overflow-wrap: anywhere;
        }

        .ai-history-message {
          color: #b8c7d3;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .ai-history-time {
          color: #7690a3;
          text-align: right;
        }

        .ai-risk-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 12px;
          padding: 0 20px 20px;
        }

        .ai-risk-computer {
          width: 100%;
          min-width: 0;
          text-align: left;
          cursor: pointer;
          padding: 15px;
          border: 1px solid ${COLORS.border};
          border-radius: 10px;
          color: ${COLORS.text};
          transition: border-color .2s ease, background .2s ease;
        }

        .ai-risk-computer:hover {
          border-color: ${COLORS.cyan};
        }

        .ai-risk-computer-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 10px;
          font-size: 10px;
          font-weight: 800;
        }

        .ai-risk-computer-name {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
          min-width: 0;
        }

        .ai-risk-computer-name strong {
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .ai-top-label {
          color: ${COLORS.cyan};
          font-size: 9px;
          letter-spacing: .5px;
        }

        .ai-health-row {
          display: flex;
          justify-content: space-between;
          margin-top: 13px;
          color: ${COLORS.muted};
          font-size: 11px;
        }

        .ai-health-row strong {
          color: ${COLORS.text};
        }

        .ai-selected-label {
          margin-top: 10px;
          color: ${COLORS.cyan};
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .5px;
        }

        .ai-page-footer {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px 18px;
          padding: 4px 2px 12px;
          color: #7690a3;
          font-size: 10px;
        }

        .ai-page-footer strong {
          color: ${COLORS.text};
        }

        @media (max-width: 900px) {
          .ai-recommendation-body {
            grid-template-columns: minmax(0, 1fr) 155px;
            gap: 16px;
          }

          .ai-action-text {
            font-size: 18px;
          }

          .ai-history-row {
            grid-template-columns: 100px 65px minmax(0, 1fr);
          }

          .ai-history-time {
            grid-column: 1 / -1;
            text-align: left;
          }
        }

        @media (max-width: 650px) {
          .ai-page-title {
            font-size: 25px;
          }

          .ai-page-header {
            gap: 15px;
          }

          .ai-header-controls {
            width: 100%;
          }

          .ai-computer-select {
            flex: 1 1 100%;
            justify-content: space-between;
            min-width: 0;
          }

          .ai-computer-select select {
            flex: 1;
            min-width: 0;
            width: 0;
          }

          .ai-recommendation-body {
            grid-template-columns: minmax(0, 1fr);
            padding: 17px;
          }

          .ai-risk-box {
            padding: 16px;
          }

          .ai-two-column,
          .ai-three-column {
            grid-template-columns: minmax(0, 1fr);
          }

          .ai-panel-body {
            padding: 15px;
          }

          .ai-history-row {
            grid-template-columns: minmax(0, 1fr);
            gap: 7px;
          }

          .ai-history-time {
            grid-column: auto;
          }

          .ai-risk-grid {
            grid-template-columns: minmax(0, 1fr);
            padding: 0 15px 15px;
          }

          .ai-live-details {
            width: 100%;
            justify-content: space-between;
          }

          .ai-page-footer {
            flex-direction: column;
          }
        }


        .gemini-report-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 18px;
  padding: 22px;
  background:
    radial-gradient(
      ellipse at 0% 0%,
      rgba(39, 217, 208, 0.10),
      transparent 55%
    ),
    #0a1b2b;
  border-bottom: 1px solid rgba(39, 217, 208, 0.16);
}
.gemini-report-heading {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.gemini-icon-box {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 52px;
  height: 52px;
  border: 1px solid rgba(39, 217, 208, 0.35);
  border-radius: 15px;
  background: linear-gradient(
    145deg,
    rgba(39, 217, 208, 0.19),
    rgba(39, 217, 208, 0.04)
  );
  color: #27d9d0;
  font-size: 29px;
  box-shadow: 0 0 24px rgba(39, 217, 208, 0.07);
}
.gemini-report-title-wrap .ai-eyebrow {
  margin-bottom: 5px;
}
.gemini-report-title {
  margin: 0;
  color: #f5f7fa;
  font-size: 21px;
  font-weight: 800;
  line-height: 1.35;
}
.gemini-report-subtitle {
  margin: 5px 0 0;
  color: #8fa6b8;
  font-size: 12px;
  line-height: 1.6;
}
.gemini-header-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 11px;
}
.gemini-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border: 1px solid #244156;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 800;
  white-space: nowrap;
}
.gemini-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}
.gemini-status.is-ready {
  color: #32d583;
  background: rgba(50, 213, 131, 0.08);
  border-color: rgba(50, 213, 131, 0.2);
}
.gemini-status.is-loading {
  color: #27d9d0;
  background: rgba(39, 217, 208, 0.08);
}
.gemini-status.is-loading .gemini-status-dot {
  animation: gemini-pulse 1.1s ease-in-out infinite;
}
.gemini-status.is-error {
  color: #ff858d;
  background: rgba(255, 77, 95, 0.08);
  border-color: rgba(255, 77, 95, 0.25);
}
.gemini-status.is-stale {
  color: #f5c451;
  background: rgba(245, 196, 81, 0.08);
  border-color: rgba(245, 196, 81, 0.25);
}
.gemini-status.is-idle {
  color: #8fa6b8;
}
.gemini-generate-button {
  min-height: 38px;
  white-space: nowrap;
}
.gemini-report-body {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
.gemini-context-bar {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 17px;
  border: 1px solid #203d53;
  border-radius: 12px;
  background: linear-gradient(110deg, #10283d, #0d2133);
}
.gemini-context-computer {
  display: flex;
  align-items: center;
  flex: 1 1 220px;
  gap: 12px;
  min-width: 0;
}
.gemini-context-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(39, 217, 208, 0.09);
  color: #27d9d0;
  font-size: 21px;
}
.gemini-context-computer > div:last-child {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.gemini-context-computer strong {
  color: #f5f7fa;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.gemini-small-label {
  display: block;
  color: #8fa6b8;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.8px;
}
.gemini-context-caption {
  color: #7690a3;
  font-size: 10px;
}
.gemini-context-divider {
  width: 1px;
  align-self: stretch;
  background: #244156;
}
.gemini-context-risk,
.gemini-context-status {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  flex: 0 0 auto;
}
.gemini-risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 800;
}
.gemini-context-status strong {
  font-size: 11px;
}
.gemini-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.gemini-section-heading h3 {
  margin: 0;
  color: #f5f7fa;
  font-size: 15px;
  font-weight: 800;
}
.gemini-section-heading p {
  margin: 5px 0 0;
  color: #8fa6b8;
  font-size: 13px;
  line-height: 1.6;
}
.gemini-live-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #8fa6b8;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.7px;
}
.gemini-live-label span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #32d583;
  box-shadow: 0 0 8px rgba(50, 213, 131, 0.45);
}
.gemini-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.gemini-metric-tile {
  position: relative;
  min-width: 0;
  padding: 15px;
  border: 1px solid #203d53;
  border-radius: 11px;
  background: #0b1d2d;
}
.gemini-metric-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}
.gemini-metric-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(39, 217, 208, 0.08);
  color: #27d9d0;
  font-size: 17px;
}
.gemini-metric-indicator {
  font-size: 9px;
  font-weight: 700;
  text-align: right;
}
.gemini-metric-indicator.metric-warning {
  color: #ff9f43;
}
.gemini-metric-indicator.metric-normal {
  color: #32d583;
}
.gemini-metric-label {
  display: block;
  color: #a9bdcc;
  font-size: 11px;
  font-weight: 600;
}
.gemini-metric-value {
  margin: 5px 0 13px;
  color: #f5f7fa;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.7px;
}
.gemini-metric-track {
  position: relative;
  height: 6px;
  overflow: visible;
  border-radius: 20px;
  background: #071421;
}
.gemini-metric-fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.4s ease;
}
.gemini-threshold-marker {
  position: absolute;
  top: -3px;
  width: 2px;
  height: 12px;
  border-radius: 2px;
  background: #f5f7fa;
  opacity: 0.75;
}
.gemini-metric-foot {
  display: block;
  margin-top: 11px;
  color: #7690a3;
  font-size: 10px;
}
.gemini-welcome {
  padding: 32px 20px;
  text-align: center;
  border: 1px dashed #28506b;
  border-radius: 12px;
  background:
    radial-gradient(
      ellipse at 50% 0%,
      rgba(39, 217, 208, 0.07),
      transparent 65%
    ),
    #0b1d2d;
}
.gemini-welcome-symbol {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin: 0 auto 15px;
  border: 1px solid rgba(39, 217, 208, 0.25);
  border-radius: 16px;
  background: rgba(39, 217, 208, 0.08);
  color: #27d9d0;
  font-size: 29px;
}
.gemini-welcome h3 {
  margin: 0;
  color: #f5f7fa;
  font-size: 16px;
  line-height: 1.5;
}
.gemini-welcome p {
  max-width: 520px;
  margin: 9px auto 18px;
  color: #8fa6b8;
  font-size: 12px;
  line-height: 1.9;
}
.gemini-loading-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 15px;
  min-width: 0;
  padding: 20px;
  overflow: hidden;
  border: 1px solid rgba(39, 217, 208, 0.2);
  border-radius: 12px;
  background: #0b1d2d;
}
.gemini-loading-orbit {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border: 2px solid rgba(39, 217, 208, 0.2);
  border-top-color: #27d9d0;
  border-radius: 50%;
  color: #27d9d0;
  font-size: 20px;
  animation: gemini-spin 1.5s linear infinite;
}
.gemini-loading-card > div:nth-child(2) {
  min-width: 0;
}
.gemini-loading-card strong {
  color: #f5f7fa;
  font-size: 13px;
}
.gemini-loading-card p {
  margin: 5px 0 0;
  color: #8fa6b8;
  font-size: 11px;
  line-height: 1.7;
}
.gemini-loading-bar {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 3px;
  overflow: hidden;
  background: #10283d;
}
.gemini-loading-bar span {
  display: block;
  width: 35%;
  height: 100%;
  background: #27d9d0;
  animation: gemini-progress 1.6s ease-in-out infinite;
}
.gemini-message {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px;
  border: 1px solid;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.8;
}
.gemini-message-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 27px;
  height: 27px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 800;
}
.gemini-message strong {
  display: block;
  margin-bottom: 3px;
  color: #f5f7fa;
}
.gemini-message p {
  margin: 0;
  overflow-wrap: anywhere;
}
.gemini-message-error {
  color: #ffaaaa;
  border-color: rgba(255, 77, 95, 0.3);
  background: rgba(255, 77, 95, 0.07);
}
.gemini-message-error .gemini-message-icon {
  color: #ff858d;
  background: rgba(255, 77, 95, 0.13);
}
.gemini-message-error p + span {
  display: block;
  margin-top: 5px;
  color: #b8c7d3;
}
.gemini-message-warning {
  color: #f5d68b;
  border-color: rgba(245, 196, 81, 0.3);
  background: rgba(245, 196, 81, 0.07);
}
.gemini-message-warning .gemini-message-icon {
  color: #f5c451;
  background: rgba(245, 196, 81, 0.12);
}
.gemini-summary-card {
  position: relative;
  padding: 21px;
  overflow: hidden;
  border: 1px solid rgba(39, 217, 208, 0.25);
  border-radius: 12px;
  background:
    radial-gradient(
      ellipse at 100% 0%,
      rgba(39, 217, 208, 0.09),
      transparent 48%
    ),
    linear-gradient(135deg, #10283d, #0b1d2d);
}
.gemini-summary-top {
  display: flex;
  align-items: center;
  gap: 12px;
}
.gemini-summary-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 39px;
  height: 39px;
  border: 1px solid rgba(39, 217, 208, 0.25);
  border-radius: 11px;
  background: rgba(39, 217, 208, 0.09);
  color: #27d9d0;
  font-size: 22px;
}
.gemini-summary-top h3 {
  margin: 4px 0 0;
  color: #f5f7fa;
  font-size: 16px;
}
.gemini-summary-tag {
  margin-left: auto;
  padding: 6px 9px;
  border: 1px solid rgba(39, 217, 208, 0.2);
  border-radius: 6px;
  color: #27d9d0;
  background: rgba(39, 217, 208, 0.06);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.8px;
}

.gemini-summary-text {
  margin: 20px 0;
  color: #d4e1eb;
  font-size: 16px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}

.gemini-summary-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  padding-top: 13px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  color: #8fa6b8;
  font-size: 10px;
}
.gemini-findings-heading {
  margin-top: 2px;
}
.gemini-findings-count {
  color: #8fa6b8;
  font-size: 10px;
}
.gemini-insight-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 13px;
  align-items: stretch;
}
.gemini-insight-card {
  position: relative;
  min-width: 0;
  padding: 17px;
  border: 1px solid #203d53;
  border-radius: 11px;
  background: #0b1d2d;
  transition:
    border-color 0.2s ease,
    transform 0.2s ease;
}
.gemini-insight-card:hover {
  transform: translateY(-2px);
  border-color: #315b70;
}
.gemini-causes-card {
  border-top: 2px solid #f5c451;
}
.gemini-actions-card {
  border-top: 2px solid #27d9d0;
}
.gemini-prevention-card {
  border-top: 2px solid #32d583;
}
.gemini-insight-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15px;
}
.gemini-insight-icon {
  display: grid;
  place-items: center;
  width: 37px;
  height: 37px;
  border: 1px solid #244156;
  border-radius: 10px;
  background: #10283d;
  color: #27d9d0;
  font-size: 22px;
}
.gemini-causes-card .gemini-insight-icon {
  color: #f5c451;
}
.gemini-prevention-card .gemini-insight-icon {
  color: #32d583;
}
.gemini-insight-number {
  color: #7690a3;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
}
.gemini-insight-card h3 {
  margin: 0;
  color: #f5f7fa;
  font-size: 17px;
  line-height: 1.5;
}

.gemini-insight-subtitle {
  margin: 6px 0 17px;
  color: #8fa6b8;
  font-size: 13px;
  line-height: 1.7;
}
.gemini-insight-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.gemini-insight-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: #d4e1eb;
  font-size: 15px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}

.gemini-list-marker {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 6px;
  background: rgba(39, 217, 208, 0.09);
  color: #27d9d0;
  font-size: 10px;
  font-weight: 800;
}
.gemini-causes-card .gemini-list-marker {
  color: #f5c451;
  background: rgba(245, 196, 81, 0.09);
}
.gemini-prevention-card .gemini-list-marker {
  color: #32d583;
  background: rgba(50, 213, 131, 0.09);
}
.gemini-insight-empty {
  color: #8fa6b8;
  font-size: 14px;
  line-height: 1.8;
}
.gemini-verification-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border: 1px solid #203d53;
  border-radius: 9px;
  background: rgba(16, 40, 61, 0.6);
}
.gemini-verification-icon {
  color: #27d9d0;
  font-size: 17px;
  line-height: 1.3;
}
.gemini-verification-note strong {
  color: #c8d6e5;
  font-size: 14px;
}
.gemini-verification-note p {
  margin: 5px 0 0;
  color: #8fa6b8;
  font-size: 13px;
  line-height: 1.8;
}
@keyframes gemini-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes gemini-pulse {
  50% {
    opacity: 0.35;
    transform: scale(0.8);
  }
}
@keyframes gemini-progress {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(310%);
  }
}
/* Gemini report responsive layout */
@media (max-width: 1000px) {
  .gemini-insight-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
.gemini-context-bar {
    flex-wrap: wrap;
  }
.gemini-context-computer {
    flex-basis: 100%;
  }
.gemini-context-divider {
    display: none;
  }
}
@media (max-width: 650px) {
  .gemini-report-header {
    align-items: flex-start;
    padding: 16px;
  }
.gemini-report-heading {
    align-items: flex-start;
  }
.gemini-icon-box {
    width: 43px;
    height: 43px;
    border-radius: 12px;
    font-size: 24px;
  }
.gemini-report-title {
    font-size: 18px;
  }
.gemini-header-right {
    width: 100%;
    justify-content: space-between;
  }
.gemini-generate-button {
    flex: 1 1 auto;
  }
.gemini-report-body {
    gap: 17px;
  }
.gemini-context-bar {
    align-items: flex-start;
    gap: 16px;
    padding: 14px;
  }
.gemini-context-risk,
  .gemini-context-status {
    flex: 1 1 100px;
  }
.gemini-metric-grid,
  .gemini-insight-grid {
    grid-template-columns: minmax(0, 1fr);
  }
.gemini-metric-tile {
    padding: 14px;
  }
.gemini-summary-card {
    padding: 16px;
  }
.gemini-summary-text {
    font-size: 16px;
  }
.gemini-insight-card {
    padding: 16px;
  }
.gemini-loading-card {
    align-items: flex-start;
    padding: 17px;
  }
.gemini-summary-tag {
    font-size: 8px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gemini-loading-orbit,
  .gemini-loading-bar span,
  .gemini-status.is-loading .gemini-status-dot {
    animation: none;
  }
.gemini-insight-card,
  .gemini-metric-fill {
    transition: none;
  }
}
      `}</style>

      
    </div>

  );
}

export default AIPrediction;
