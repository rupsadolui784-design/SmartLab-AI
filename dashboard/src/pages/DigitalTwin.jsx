import React, { useEffect, useState } from "react";

import { getComputers } from "../services/api";

import PCNode from "../components/PCNode";
import PCDetailsPanel from "../components/PCDetailsPanel";
import MetricCard from "../components/MetricCard";

function DigitalTwin({ onViewAnalysis }) {
  const [computers, setComputers] = useState([]);
  const [selectedPC, setSelectedPC] = useState(null);
  const [loading, setLoading] = useState(true);

  /* =========================================================
     LOAD COMPUTERS
  ========================================================= */

  async function loadComputers() {
    try {
      const data = await getComputers();
      setComputers(data);
    } catch (error) {
      console.error("Digital Twin error:", error);
    } finally {
      setLoading(false);
    }
  }

  /* =========================================================
     LIVE REFRESH
  ========================================================= */

  useEffect(() => {
    loadComputers();

    const interval = setInterval(loadComputers, 3000);

    return () => clearInterval(interval);
  }, []);

  /* =========================================================
     SYSTEM COUNTS
  ========================================================= */

  const healthyCount = computers.filter(
    (pc) => pc.status === "healthy"
  ).length;

  const warningCount = computers.filter(
    (pc) => pc.status === "warning"
  ).length;

  const offlineCount = computers.filter(
    (pc) => pc.status === "offline"
  ).length;

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <main className="page-content digital-twin-page">

      {/* =====================================================
          PAGE HEADER
      ===================================================== */}

      <section className="welcome-section">

        <div>

          <p className="eyebrow">
            DIGITAL ENVIRONMENT
          </p>

          <h1>
            Laboratory Digital Twin
          </h1>

          <p className="welcome-text">
            Interactive real-time representation of
            Laboratory A computer systems
          </p>

        </div>

        <div className="system-status">

          <span className="status-dot"></span>

          Digital Twin Live

        </div>

      </section>


      {/* =====================================================
          TOP INFORMATION
      ===================================================== */}

      <section className="metrics-grid">

        <MetricCard
          title="Connected Computers"
          value={computers.length}
          subtitle="Systems being monitored"
          type="blue"
          icon="▣"
        />

        <MetricCard
          title="Healthy"
          value={healthyCount}
          subtitle="Operating normally"
          type={
            computers.length === 0
              ? "cyan"
              : healthyCount === 0
              ? "red"
              : healthyCount / computers.length >= 0.7
              ? "green"
              : healthyCount / computers.length >= 0.4
              ? "yellow"
              : "red"
          }
          icon="✓"
        />

        <MetricCard
          title="Attention Required"
          value={warningCount}
          subtitle="Potential performance issues"
          type={
            computers.length === 0
              ? "cyan"
              : warningCount === 0
              ? "green"
              : warningCount <= 2
              ? "yellow"
              : "red"
          }
          icon="!"
        />

        <MetricCard
          title="Offline"
          value={offlineCount}
          subtitle="No recent heartbeat"
          type={
            computers.length === 0
              ? "cyan"
              : offlineCount === 0
              ? "green"
              : offlineCount <= 1
              ? "yellow"
              : "red"
          }
          icon="◉"
        />

      </section>


      {/* =====================================================
          DIGITAL TWIN ROOM
      ===================================================== */}

      <section className="panel">

        <div className="panel-header">

          <div>

            <p className="panel-label">
              LIVE SIMULATION
            </p>

            <h2>
              Computer Laboratory — Room A
            </h2>

          </div>

          <div className="room-live">

            <span></span>

            LIVE MONITORING

          </div>

        </div>


        <div className="lab-room">

          {/* =================================================
              ROOM HEADER
          ================================================= */}

          <div className="room-top">

            <span>
              LABORATORY A • DIGITAL TWIN
            </span>

            <span>
              {computers.length} SYSTEMS
            </span>

          </div>


          {/* =================================================
              INSTRUCTOR DISPLAY
          ================================================= */}

          <div className="lab-board">

            <span className="board-label">
              SMARTLAB AI • INSTRUCTOR DISPLAY
            </span>

          </div>


          {/* =================================================
              COMPUTER GRID
          ================================================= */}

          <div className="pc-grid">

            {computers.map((pc) => (

              <PCNode
                key={pc.computer_id}
                pc={pc}
                onClick={setSelectedPC}
              />

            ))}

          </div>


          {/* =================================================
              INSTRUCTOR DESK
          ================================================= */}

          <div className="instructor-desk">
            INSTRUCTOR DESK
          </div>

        </div>


        {/* =================================================
            LEGEND
        ================================================= */}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "25px",
            padding: "5px 18px 20px",
            flexWrap: "wrap",
          }}
        >

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              fontSize: "10px",
              color: "var(--muted)",
            }}
          >

            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: "var(--green)",
              }}
            ></span>

            Healthy

          </div>


          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              fontSize: "10px",
              color: "var(--muted)",
            }}
          >

            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: "var(--yellow)",
              }}
            ></span>

            Warning

          </div>


          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              fontSize: "10px",
              color: "var(--muted)",
            }}
          >

            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: "var(--red)",
              }}
            ></span>

            Offline

          </div>

        </div>

      </section>


      {/* =====================================================
          LIVE STATUS
      ===================================================== */}

      <section className="bottom-grid">

        {/* ===================================================
            ENVIRONMENT MONITORING
        =================================================== */}

        <div className="panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                DIGITAL TWIN STATUS
              </p>

              <h2>
                Environment Monitoring
              </h2>

            </div>

          </div>


          <div className="health-items">

            {/* =================================================
                COMPUTER CONNECTIVITY
            ================================================= */}

            <div className="health-item">

              <div className="health-icon">
                ◉
              </div>

              <div className="health-info">

                <div>

                  <span>
                    Computer Connectivity
                  </span>

                  <strong>
                    {computers.length - offlineCount}/
                    {computers.length}
                  </strong>

                </div>

                <div className="health-bar">

                  <div
                    style={{
                      width: computers.length
                        ? `${(
                            ((computers.length -
                              offlineCount) /
                              computers.length) *
                            100
                          ).toFixed(1)}%`
                        : "0%",
                    }}
                  ></div>

                </div>

              </div>

            </div>


            {/* =================================================
                HEALTHY SYSTEMS
            ================================================= */}

            <div className="health-item">

              <div className="health-icon">
                ✓
              </div>

              <div className="health-info">

                <div>

                  <span>
                    Healthy Systems
                  </span>

                  <strong>
                    {healthyCount}/
                    {computers.length}
                  </strong>

                </div>

                <div className="health-bar">

                  <div
                    style={{
                      width: computers.length
                        ? `${(
                            (healthyCount /
                              computers.length) *
                            100
                          ).toFixed(1)}%`
                        : "0%",
                    }}
                  ></div>

                </div>

              </div>

            </div>


            {/* =================================================
                WARNING SYSTEMS
            ================================================= */}

            <div className="health-item">

              <div className="health-icon">
                !
              </div>

              <div className="health-info">

                <div>

                  <span>
                    Systems Requiring Attention
                  </span>

                  <strong>
                    {warningCount}
                  </strong>

                </div>

                <div className="health-bar">

                  <div
                    style={{
                      width: computers.length
                        ? `${(
                            (warningCount /
                              computers.length) *
                            100
                          ).toFixed(1)}%`
                        : "0%",
                    }}
                  ></div>

                </div>

              </div>

            </div>


            {/* =================================================
                MONITORING INTERVAL
            ================================================= */}

            <div className="health-item">

              <div className="health-icon">
                ⟳
              </div>

              <div className="health-info">

                <div>

                  <span>
                    Monitoring Interval
                  </span>

                  <strong>
                    3 sec
                  </strong>

                </div>

                <div className="health-bar">

                  <div
                    style={{
                      width: "100%",
                    }}
                  ></div>

                </div>

              </div>

            </div>

          </div>

        </div>


        {/* ===================================================
            DIGITAL TWIN CONTROLS
        =================================================== */}

        <div className="panel alerts-panel">

          <div className="panel-header">

            <div>

              <p className="panel-label">
                INTERACTION
              </p>

              <h2>
                Digital Twin Controls
              </h2>

            </div>

          </div>


          <div className="alert-item">

            <div className="alert-icon info">
              ⓘ
            </div>

            <div className="alert-content">

              <strong>
                Select a computer
              </strong>

              <span>
                Click any PC to inspect its live metrics.
              </span>

            </div>

          </div>


          <div className="alert-item">

            <div className="alert-icon success">
              ✓
            </div>

            <div className="alert-content">

              <strong>
                Real-time simulation active
              </strong>

              <span>
                Computer states refresh automatically.
              </span>

            </div>

          </div>


          <div className="alert-item">

            <div className="alert-icon warning">
              !
            </div>

            <div className="alert-content">

              <strong>
                AI monitoring enabled
              </strong>

              <span>
                Abnormal CPU, RAM and disk behaviour is
                evaluated by SmartLab AI.
              </span>

            </div>

          </div>

        </div>

      </section>


      {/* =====================================================
          LOADING
      ===================================================== */}

      {loading && (
        <div className="loading-indicator">
          Loading digital twin...
        </div>
      )}


      {/* =====================================================
          PC DETAILS
      ===================================================== */}

      <PCDetailsPanel
        pc={selectedPC}
        onClose={() => setSelectedPC(null)}
        onViewAnalysis={onViewAnalysis}
      />

    </main>
  );
}

export default DigitalTwin;