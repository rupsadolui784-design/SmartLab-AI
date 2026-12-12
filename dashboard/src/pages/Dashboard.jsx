import React, { useEffect, useState } from "react";

import {
  getComputers,
  getLabSummary,
  getComputerDetails,
  getComputerAnalysis,
} from "../services/api";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import MetricCard from "../components/MetricCard";
import PCNode from "../components/PCNode";
import PCDetailsPanel from "../components/PCDetailsPanel";

function Dashboard({
  user,
  setActivePage,
  onViewAnalysis,
}) {
  const [computers, setComputers] = useState([]);
  const [summary, setSummary] = useState({});

  const [selectedPC, setSelectedPC] = useState(null);

  const [cpuData, setCpuData] = useState([]);
  const [ramData, setRamData] = useState([]);
  const [healthData, setHealthData] = useState([]);

  const [loading, setLoading] = useState(true);

  /* =========================================================
     AI INSIGHT STATE
  ========================================================= */

  const [aiInsight, setAiInsight] = useState(null);

  /* =========================================================
     COMPUTER DISPLAY NAME
     
     Real Mode:
       LAB-REAL-001
       LAB-REAL-002
       ...

     Simulation Mode:
       SIM-PC-001
       SIM-PC-002
       ...
  ========================================================= */

  function getComputerName(pc) {
    if (!pc) {
      return "Unknown PC";
    }

    /*
      The backend should provide the correct hostname.

      We prefer hostname so UUIDs are not shown to the user.
    */

    if (pc.hostname) {
      return pc.hostname;
    }

    /*
      Simulator IDs already use the correct display format.
    */

    if (
      pc.computer_id &&
      pc.computer_id.startsWith("SIM-PC-")
    ) {
      return pc.computer_id;
    }

    /*
      Fallback only if no friendly hostname exists.
    */

    return pc.computer_id || "Unknown PC";
  }

function parseTimestamp(timestamp) {
  if (!timestamp) {
    return Date.now();
  }

  if (typeof timestamp === "string") {
    const value = timestamp.trim();

    // Backend timestamps are UTC but may not contain "Z"
    if (
      !value.endsWith("Z") &&
      !value.includes("+") &&
      !/[+-]\d{2}:\d{2}$/.test(value)
    ) {
      return new Date(`${value}Z`).getTime();
    }
  }

  const parsed = new Date(timestamp).getTime();

  return Number.isNaN(parsed) ? Date.now() : parsed;
}


  /* =========================================================
     LOAD DASHBOARD DATA
  ========================================================= */

  async function loadData() {
    try {
      const [computerData, summaryData] =
        await Promise.all([
          getComputers(),
          getLabSummary(),
        ]);

      /*
        IMPORTANT:

        Do NOT limit the computers array.

        The backend returns only the computers belonging
        to the currently selected monitoring mode.

        Therefore:

        Real Mode:
          LAB-REAL-001
          LAB-REAL-002
          ...

        Simulation Mode:
          SIM-PC-001
          SIM-PC-002
          ...
          
        If the user enters 5 simulator PCs, all 5 returned
        computers will be displayed.
      */

      const currentComputers =
        Array.isArray(computerData)
          ? computerData
          : [];

      setComputers(currentComputers);
      setSummary(summaryData || {});

      /* =====================================================
         LOAD LIVE AI ANALYSIS
      ===================================================== */

      if (currentComputers.length > 0) {
        const analysisResponses =
          await Promise.all(
            currentComputers.map(
              async (pc) => {
                try {
                  const analysis =
                    await getComputerAnalysis(
                      pc.computer_id
                    );

                  return {
                    ...analysis,

                    /*
                      Keep internal computer ID
                      for API operations.
                    */
                    computer_id:
                      pc.computer_id,

                    /*
                      Keep friendly display name.
                    */
                    hostname:
                      pc.hostname ||
                      pc.computer_id,
                  };
                } catch (error) {
                  console.error(
                    `AI analysis error for ${pc.computer_id}:`,
                    error
                  );

                  return null;
                }
              }
            )
          );

        const validAnalyses =
          analysisResponses.filter(
            Boolean
          );

        if (validAnalyses.length > 0) {
          /*
            Select the computer with the highest risk.

            Lower health score = higher risk.
          */

          const highestRisk =
            validAnalyses.reduce(
              (highest, current) => {
                const highestHealth =
                  Number(
                    highest.health_score ??
                      100
                  );

                const currentHealth =
                  Number(
                    current.health_score ??
                      100
                  );

                return currentHealth <
                  highestHealth
                  ? current
                  : highest;
              }
            );

          setAiInsight(
            highestRisk
          );
        } else {
          setAiInsight(null);
        }

        /* ===================================================
           FETCH RECENT METRICS FROM ALL COMPUTERS
        =================================================== */

        const metricResponses =
          await Promise.all(
            currentComputers.map(
              async (pc) => {
                try {
                  const response =
                    await fetch(
                      `http://127.0.0.1:8000/api/computers/${pc.computer_id}/metrics?limit=20`
                    );

                  if (!response.ok) {
                    return [];
                  }

                  return await response.json();
                } catch (error) {
                  console.error(
                    `Metrics error for ${pc.computer_id}:`,
                    error
                  );

                  return [];
                }
              }
            )
          );

        /* ===================================================
           COMBINE ALL COMPUTER METRICS
        =================================================== */

        const allMetrics =
          metricResponses.flat();

        if (allMetrics.length > 0) {
          /*
            Group metrics by timestamp.

            In simulation mode this averages all active
            simulator PCs.

            In real mode this averages all active
            real laboratory PCs.
          */

          const grouped = {};

          allMetrics.forEach(
            (metric) => {
              if (!metric.timestamp) {
                return;
              }

              const timestamp = parseTimestamp(
  metric.timestamp
);

const timeKey =
  Math.floor(timestamp / 5000) * 5000;

              if (!grouped[timeKey]) {
                grouped[timeKey] = {
                  cpu: [],
                  ram: [],
                  health: [],
                };
              }

              if (
                typeof metric.cpu_percent ===
                "number"
              ) {
                grouped[
                  timeKey
                ].cpu.push(
                  metric.cpu_percent
                );
              }

              if (
                typeof metric.ram_percent ===
                "number"
              ) {
                grouped[
                  timeKey
                ].ram.push(
                  metric.ram_percent
                );
              }

              if (
                typeof metric.health_score ===
                "number"
              ) {
                grouped[
                  timeKey
                ].health.push(
                  metric.health_score
                );
              }
            }
          );

          const formattedData =
  Object.entries(grouped)
    .sort(
      ([timeA], [timeB]) =>
        Number(timeA) - Number(timeB)
    )
    .slice(-20)
    .map(
      ([time, values]) => {
        const average = (array) =>
          array.length
            ? Number(
                (
                  array.reduce(
                    (sum, value) =>
                      sum + value,
                    0
                  ) / array.length
                ).toFixed(1)
              )
            : 0;

        const timestamp = Number(time);

        return {
          timestamp,

          time: new Date(
            timestamp
          ).toLocaleTimeString(
            "en-IN",
            {
              hour: "numeric",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            }
          ),

          cpu: average(values.cpu),

          ram: average(values.ram),

          health: average(values.health),
        };
      }
    );

          setCpuData(
            formattedData
          );

          setRamData(
            formattedData
          );

          setHealthData(
            formattedData
          );
        } else {
          setCpuData([]);
          setRamData([]);
          setHealthData([]);
        }
      } else {
        /*
          No computers in the currently selected mode.
        */

        setAiInsight(null);

        setCpuData([]);
        setRamData([]);
        setHealthData([]);
      }
    } catch (error) {
      console.error(
        "SmartLab API error:",
        error
      );

      setAiInsight(null);
      setComputers([]);
      setSummary({});

      setCpuData([]);
      setRamData([]);
      setHealthData([]);
    } finally {
      setLoading(false);
    }
  }

  /* =========================================================
     INITIAL LOAD + LIVE REFRESH
  ========================================================= */

  useEffect(() => {
    loadData();

    const interval = setInterval(
      loadData,
      5000
    );

    return () =>
      clearInterval(interval);
  }, []);

  /* =========================================================
     PC DETAILS
  ========================================================= */

  async function handlePCClick(pc) {
    try {
      const details =
        await getComputerDetails(
          pc.computer_id
        );

      /*
        Preserve the friendly PC name even if the
        details endpoint doesn't return hostname.
      */

      setSelectedPC({
        ...details,

        computer_id:
          details?.computer_id ||
          pc.computer_id,

        hostname:
          details?.hostname ||
          pc.hostname ||
          getComputerName(pc),
      });
    } catch (error) {
      console.error(
        "Failed to load PC details:",
        error
      );

      setSelectedPC(pc);
    }
  }

  /* =========================================================
     OPEN DIGITAL TWIN
  ========================================================= */

  function handleOpenDigitalTwin() {
    if (
      typeof setActivePage ===
      "function"
    ) {
      setActivePage(
        "Digital Twin"
      );
    }
  }

  /* =========================================================
     CUSTOM TOOLTIP
  ========================================================= */

  function CustomTooltip({
    active,
    payload,
    label,
  }) {
    if (
      !active ||
      !payload ||
      !payload.length
    ) {
      return null;
    }

    return (
      <div
        style={{
          background: "#0a1b2b",
          border:
            "1px solid #183a52",
          borderRadius: "8px",
          padding: "10px 12px",
          boxShadow:
            "0 8px 25px rgba(0,0,0,0.35)",
        }}
      >
        <p
          style={{
            margin:
              "0 0 6px",
            color: "#8fa6b8",
            fontSize: "10px",
          }}
        >
          {label}
        </p>

        {payload.map(
          (item, index) => (
            <p
              key={index}
              style={{
                margin:
                  "3px 0",
                color:
                  "#f5f7fa",
                fontSize:
                  "11px",
              }}
            >
              {item.name}:{" "}
              <strong>
                {item.value}%
              </strong>
            </p>
          )
        )}
      </div>
    );
  }

  /* =========================================================
     CHART CONFIG
  ========================================================= */

  const chartMargin = {
    top: 5,
    right: 8,
    left: -20,
    bottom: 0,
  };

  /* =========================================================
     MODE DETECTION
     
     This is only used for the empty chart message.

     The actual number of PCs always comes from
     /api/computers.
  ========================================================= */

  const isSimulationMode =
    computers.some(
      (pc) =>
        pc.computer_id &&
        pc.computer_id.startsWith(
          "SIM-PC-"
        )
    );

  const waitingMessage =
    isSimulationMode
      ? "Waiting for simulation data..."
      : "Waiting for monitoring data...";

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <main className="page-content">

      {/* =====================================================
          WELCOME
      ===================================================== */}

      <section className="welcome-section">

        <div>
          <p className="eyebrow">
            LABORATORY OVERVIEW
          </p>

          <h1>
            Good Morning,{" "}
            {user?.full_name ||
              user?.username ||
              "Administrator"}
          </h1>

          <p className="welcome-text">
            Laboratory A • Real-time computer
            monitoring and predictive intelligence
          </p>
        </div>

        <div className="system-status">

          <span className="status-dot"></span>

          System Online

        </div>

      </section>


      {/* =====================================================
          METRICS
      ===================================================== */}

      <section className="metrics-grid">

        <MetricCard
          title="Total Computers"
          value={
            summary.total_computers ??
            computers.length ??
            0
          }
          subtitle="Registered laboratory systems"
          type="blue"
          icon="▣"
        />

        <MetricCard
          title="Healthy Systems"
          value={
            summary.healthy ?? 0
          }
          subtitle="Operating normally"
          type={
            (
              summary.total_computers ??
              computers.length ??
              0
            ) === 0
              ? "cyan"
              : (
                  summary.healthy ??
                  0
                ) === 0
              ? "red"
              : (
                  summary.healthy ??
                  0
                ) /
                  (
                    summary.total_computers ??
                    computers.length ??
                    1
                  ) >= 0.7
              ? "green"
              : (
                  summary.healthy ??
                  0
                ) /
                  (
                    summary.total_computers ??
                    computers.length ??
                    1
                  ) >= 0.4
              ? "yellow"
              : "red"
          }
          icon="✓"
        />

        <MetricCard
          title="Warnings"
          value={
            summary.warning ?? 0
          }
          subtitle="Require attention"
          type={
            (
              summary.total_computers ??
              computers.length ??
              0
            ) === 0
              ? "cyan"
              : (
                  summary.warning ??
                  0
                ) === 0
              ? "green"
              : (
                  summary.warning ??
                  0
                ) <= 2
              ? "yellow"
              : "red"
          }
          icon="!"
        />

        <MetricCard
          title="Lab Health"
          value={`${summary.average_health ?? 0}%`}
          subtitle="Adaptive SmartLab Health Index"
          type={
            (
              summary.total_computers ??
              computers.length ??
              0
            ) === 0
              ? "cyan"
              : (
                  summary.average_health ??
                  0
                ) >= 80
              ? "green"
              : (
                  summary.average_health ??
                  0
                ) >= 60
              ? "yellow"
              : "red"
          }
          icon="✦"
        />

      </section>


      {/* =====================================================
          DIGITAL TWIN + AI INSIGHTS
      ===================================================== */}

      <section className="main-dashboard-grid">

        {/* ===================================================
            DIGITAL TWIN
        =================================================== */}

        <div className="panel digital-twin-panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                LIVE ENVIRONMENT
              </p>

              <h2>
                Digital Twin — Laboratory View
              </h2>

            </div>

            <button
              className="view-button"
              onClick={
                handleOpenDigitalTwin
              }
              type="button"
            >
              Open Digital Twin →
            </button>

          </div>


          <div className="lab-room">

            <div className="room-top">

              <span>
                COMPUTER LAB • ROOM A
              </span>

              <span className="room-live">

                <span></span>

                LIVE

              </span>

            </div>


            <div className="lab-board">

              <span className="board-label">
                INSTRUCTOR DISPLAY
              </span>

            </div>


            <div className="pc-grid">

              {/*
                IMPORTANT:

                No hardcoded number of PCs.

                Every PC returned from the backend
                is rendered.

                Therefore if the user enters 5
                simulator PCs, all 5 are shown.
              */}

              {computers.map(
                (pc) => (
                  <PCNode
                    key={
                      pc.computer_id
                    }
                    pc={pc}
                    onClick={
                      handlePCClick
                    }
                  />
                )
              )}

            </div>


            <div className="instructor-desk">
              INSTRUCTOR DESK
            </div>

          </div>

        </div>


        {/* ===================================================
            AI INSIGHTS
        =================================================== */}

        <div className="panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                INTELLIGENCE
              </p>

              <h2>
                AI Insights
              </h2>

            </div>

            <div className="ai-icon">
              ✦
            </div>

          </div>


          {/* =================================================
              DYNAMIC AI RISK CARD
          ================================================= */}

          <div className="ai-risk-card">

            {aiInsight ? (

              (() => {
                const health =
                  Number(
                    aiInsight.health_score ??
                      0
                  );

                const riskScore =
                  Math.max(
                    0,
                    Math.min(
                      100,
                      100 - health
                    )
                  );

                const priority =
                  aiInsight.priority ||
                  "LOW";

                const riskLabel =
                  priority ===
                  "CRITICAL"
                    ? "CRITICAL RISK"
                    : priority ===
                      "HIGH"
                    ? "HIGH RISK"
                    : priority ===
                      "MEDIUM"
                    ? "MEDIUM RISK"
                    : "LOW RISK";

                const riskClass =
                  priority ===
                    "CRITICAL" ||
                  priority === "HIGH"
                    ? "high"
                    : priority ===
                      "MEDIUM"
                    ? "medium"
                    : "low";

                return (
                  <>

                    <div className="risk-top">

                      <div>

                        <span
                          className={`risk-badge ${riskClass}`}
                        >
                          {riskLabel}
                        </span>

                        <h3>
                          {getComputerName(
                            aiInsight
                          )}
                        </h3>

                      </div>


                      <div className="risk-score">

                        <strong>
                          {riskScore.toFixed(
                            0
                          )}
                          %
                        </strong>

                        <span>
                          failure risk
                        </span>

                      </div>

                    </div>


                    <p>
                      {aiInsight.issue ||
                        aiInsight.reason ||
                        "No significant issue detected."}
                    </p>


                    <div className="risk-progress">

                      <div
                        style={{
                          width: `${riskScore}%`,
                        }}
                      ></div>

                    </div>


                    <div className="recommendation">

                      <div>
                        ✦
                      </div>

                      <div>

                        <span>
                          AI RECOMMENDATION
                        </span>

                        <p>
                          {aiInsight.recommended_action ||
                            "Continue normal monitoring and preventive maintenance."}
                        </p>

                      </div>

                    </div>

                  </>
                );
              })()

            ) : (

              <div
                style={{
                  padding:
                    "30px 10px",
                  textAlign:
                    "center",
                  color:
                    "var(--muted)",
                  fontSize:
                    "12px",
                }}
              >
                Waiting for AI analysis...
              </div>

            )}

          </div>


          {/* =================================================
              INSIGHT LIST
          ================================================= */}

          <div className="insight-list">

            <div className="insight">

              <div className="insight-icon warning">
                !
              </div>

              <div>

                <strong>
                  {aiInsight?.issue ||
                    "AI monitoring active"}
                </strong>

                <span>
                  {aiInsight?.computer_id
                    ? `${
                        getComputerName(
                          aiInsight
                        )
                      } • Live analysis`
                    : "Waiting for computer analysis"}
                </span>

              </div>

            </div>


            <div className="insight">

              <div className="insight-icon healthy">
                ✓
              </div>

              <div>

                <strong>
                  Laboratory intelligence
                </strong>

                <span>
                  Overall system performance continuously monitored
                </span>

              </div>

            </div>

          </div>

        </div>

      </section>


      {/* =====================================================
          ANALYTICS
      ===================================================== */}

      <section className="analytics-grid">


        {/* ===================================================
            CPU CHART
        =================================================== */}

        <div className="panel chart-panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                PERFORMANCE
              </p>

              <h2>
                CPU Utilization
              </h2>

            </div>

            <span className="chart-value">

              {cpuData.length > 0
                ? `${cpuData[
                    cpuData.length - 1
                  ].cpu}%`
                : "—"}

            </span>

          </div>


          <div className="chart-container">

            {cpuData.length > 0 ? (

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <LineChart
                  data={cpuData}
                  margin={
                    chartMargin
                  }
                >

                  <CartesianGrid
                    stroke="#17344a"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="time"
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={{
                      stroke:
                        "#17344a",
                    }}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip
                    content={
                      <CustomTooltip />
                    }
                  />

                  <Line
                    type="monotone"
                    dataKey="cpu"
                    name="CPU"
                    stroke="#2694ff"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{
                      r: 4,
                    }}
                  />

                </LineChart>

              </ResponsiveContainer>

            ) : (

              <div
                style={{
                  height:
                    "100%",
                  display:
                    "flex",
                  alignItems:
                    "center",
                  justifyContent:
                    "center",
                  color:
                    "#637d91",
                  fontSize:
                    "11px",
                }}
              >
                {waitingMessage}
              </div>

            )}

          </div>

        </div>


        {/* ===================================================
            RAM CHART
        =================================================== */}

        <div className="panel chart-panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                MEMORY
              </p>

              <h2>
                RAM Utilization
              </h2>

            </div>

            <span className="chart-value">

              {ramData.length > 0
                ? `${ramData[
                    ramData.length - 1
                  ].ram}%`
                : "—"}

            </span>

          </div>


          <div className="chart-container">

            {ramData.length > 0 ? (

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <LineChart
                  data={ramData}
                  margin={
                    chartMargin
                  }
                >

                  <CartesianGrid
                    stroke="#17344a"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="time"
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={{
                      stroke:
                        "#17344a",
                    }}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip
                    content={
                      <CustomTooltip />
                    }
                  />

                  <Line
                    type="monotone"
                    dataKey="ram"
                    name="RAM"
                    stroke="#27d9d0"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{
                      r: 4,
                    }}
                  />

                </LineChart>

              </ResponsiveContainer>

            ) : (

              <div
                style={{
                  height:
                    "100%",
                  display:
                    "flex",
                  alignItems:
                    "center",
                  justifyContent:
                    "center",
                  color:
                    "#637d91",
                  fontSize:
                    "11px",
                }}
              >
                {waitingMessage}
              </div>

            )}

          </div>

        </div>


        {/* ===================================================
            HEALTH CHART
        =================================================== */}

        <div className="panel chart-panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                HEALTH
              </p>

              <h2>
                Lab Health Trend
              </h2>

            </div>

            <span className="chart-value">

              {summary.average_health ??
                0}
              %

            </span>

          </div>


          <div className="chart-container">

            {healthData.length > 0 ? (

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <LineChart
                  data={healthData}
                  margin={
                    chartMargin
                  }
                >

                  <CartesianGrid
                    stroke="#17344a"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="time"
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={{
                      stroke:
                        "#17344a",
                    }}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fill: "#617c8f",
                      fontSize: 9,
                    }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip
                    content={
                      <CustomTooltip />
                    }
                  />

                  <Line
                    type="monotone"
                    dataKey="health"
                    name="Health"
                    stroke="#32d583"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{
                      r: 4,
                    }}
                  />

                </LineChart>

              </ResponsiveContainer>

            ) : (

              <div
                style={{
                  height:
                    "100%",
                  display:
                    "flex",
                  alignItems:
                    "center",
                  justifyContent:
                    "center",
                  color:
                    "#637d91",
                  fontSize:
                    "11px",
                }}
              >
                {waitingMessage}
              </div>

            )}

          </div>

        </div>

      </section>


      {/* =====================================================
          LOADING
      ===================================================== */}

      {loading && (
        <div className="loading-indicator">
          Connecting to SmartLab server...
        </div>
      )}


      {/* =====================================================
          PC DETAILS
      ===================================================== */}

      <PCDetailsPanel
        pc={selectedPC}
        onClose={() =>
          setSelectedPC(null)
        }
        onViewAnalysis={
          onViewAnalysis
        }
      />

    </main>
  );
}

export default Dashboard;