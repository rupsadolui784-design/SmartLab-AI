import React, { useEffect, useState } from "react";

const DEFAULT_SETTINGS = {
  refreshInterval: "5",
  cpuThreshold: "80",
  ramThreshold: "80",
  diskThreshold: "85",
  monitoringEnabled: true,
  notifications: true,
  criticalAlerts: true,
  aiPredictions: true,
};

function Settings({ user }) {
  const [refreshInterval, setRefreshInterval] = useState(
    DEFAULT_SETTINGS.refreshInterval
  );

  const [cpuThreshold, setCpuThreshold] = useState(
    DEFAULT_SETTINGS.cpuThreshold
  );

  const [ramThreshold, setRamThreshold] = useState(
    DEFAULT_SETTINGS.ramThreshold
  );

  const [diskThreshold, setDiskThreshold] = useState(
    DEFAULT_SETTINGS.diskThreshold
  );

  const [monitoringEnabled, setMonitoringEnabled] = useState(
    DEFAULT_SETTINGS.monitoringEnabled
  );

  const [notifications, setNotifications] = useState(
    DEFAULT_SETTINGS.notifications
  );

  const [criticalAlerts, setCriticalAlerts] = useState(
    DEFAULT_SETTINGS.criticalAlerts
  );

  const [aiPredictions, setAiPredictions] = useState(
    DEFAULT_SETTINGS.aiPredictions
  );

  const [saved, setSaved] = useState(false);
  const [resetMessage, setResetMessage] = useState(false);

  /*
   * =========================================================
   * LOAD SAVED SETTINGS
   * =========================================================
   */

  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem("smartlab_settings");

      if (!savedSettings) {
        return;
      }

      const settings = JSON.parse(savedSettings);

      setRefreshInterval(
        settings.refreshInterval ?? DEFAULT_SETTINGS.refreshInterval
      );

      setCpuThreshold(
        settings.cpuThreshold ?? DEFAULT_SETTINGS.cpuThreshold
      );

      setRamThreshold(
        settings.ramThreshold ?? DEFAULT_SETTINGS.ramThreshold
      );

      setDiskThreshold(
        settings.diskThreshold ?? DEFAULT_SETTINGS.diskThreshold
      );

      setMonitoringEnabled(
        settings.monitoringEnabled ?? DEFAULT_SETTINGS.monitoringEnabled
      );

      setNotifications(
        settings.notifications ?? DEFAULT_SETTINGS.notifications
      );

      setCriticalAlerts(
        settings.criticalAlerts ?? DEFAULT_SETTINGS.criticalAlerts
      );

      setAiPredictions(
        settings.aiPredictions ?? DEFAULT_SETTINGS.aiPredictions
      );
    } catch (error) {
      console.error("Unable to load SmartLab settings:", error);
    }
  }, []);

  /*
   * =========================================================
   * SAVE SETTINGS
   * =========================================================
   */

  const handleSave = () => {
    const settings = {
      refreshInterval,
      cpuThreshold,
      ramThreshold,
      diskThreshold,
      monitoringEnabled,
      notifications,
      criticalAlerts,
      aiPredictions,
    };

    try {
      localStorage.setItem(
        "smartlab_settings",
        JSON.stringify(settings)
      );

      /*
       * Notify other SmartLab components that settings changed.
       */
      window.dispatchEvent(
        new CustomEvent("smartlab-settings-updated", {
          detail: settings,
        })
      );

      setSaved(true);
      setResetMessage(false);

      setTimeout(() => {
        setSaved(false);
      }, 2500);
    } catch (error) {
      console.error("Unable to save SmartLab settings:", error);
    }
  };

  /*
   * =========================================================
   * RESET SETTINGS
   * =========================================================
   */

  const handleReset = () => {
    setRefreshInterval(DEFAULT_SETTINGS.refreshInterval);
    setCpuThreshold(DEFAULT_SETTINGS.cpuThreshold);
    setRamThreshold(DEFAULT_SETTINGS.ramThreshold);
    setDiskThreshold(DEFAULT_SETTINGS.diskThreshold);

    setMonitoringEnabled(DEFAULT_SETTINGS.monitoringEnabled);
    setNotifications(DEFAULT_SETTINGS.notifications);
    setCriticalAlerts(DEFAULT_SETTINGS.criticalAlerts);
    setAiPredictions(DEFAULT_SETTINGS.aiPredictions);

    try {
      localStorage.removeItem("smartlab_settings");

      window.dispatchEvent(
        new CustomEvent("smartlab-settings-updated", {
          detail: DEFAULT_SETTINGS,
        })
      );
    } catch (error) {
      console.error("Unable to reset SmartLab settings:", error);
    }

    setSaved(false);
    setResetMessage(true);

    setTimeout(() => {
      setResetMessage(false);
    }, 2500);
  };

  /*
   * =========================================================
   * VALIDATE THRESHOLDS
   * =========================================================
   */

  const handleThresholdChange = (setter) => (event) => {
    let value = event.target.value;

    /*
     * Allow the field to temporarily be empty while typing.
     */
    if (value === "") {
      setter("");
      return;
    }

    value = Number(value);

    if (Number.isNaN(value)) {
      return;
    }

    /*
     * Keep threshold between 1 and 100.
     */
    value = Math.min(100, Math.max(1, value));

    setter(String(value));
  };

  /*
   * =========================================================
   * TOGGLE STYLES
   * =========================================================
   */

  const toggleStyle = (enabled) => ({
    width: "42px",
    height: "22px",
    borderRadius: "20px",
    background: enabled ? "var(--cyan)" : "#183a52",
    position: "relative",
    cursor: "pointer",
    transition: "0.2s",
    flexShrink: 0,
  });

  const toggleCircleStyle = (enabled) => ({
    width: "16px",
    height: "16px",
    borderRadius: "50%",
    background: enabled ? "#071421" : "var(--muted)",
    position: "absolute",
    top: "3px",
    left: enabled ? "23px" : "3px",
    transition: "0.2s",
  });

  /*
   * =========================================================
   * TOGGLE COMPONENT
   * =========================================================
   */

  const Toggle = ({ enabled, onChange, label }) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={enabled}
      onClick={onChange}
      style={{
        ...toggleStyle(enabled),
        border: "none",
        padding: 0,
      }}
    >
      <span style={toggleCircleStyle(enabled)} />
    </button>
  );

  return (
    <main className="page-content">

      {/* =====================================================
          PAGE HEADER
      ====================================================== */}

      <p className="eyebrow">
        SYSTEM CONFIGURATION
      </p>

      <h1>
        Settings
      </h1>

      <p className="welcome-text">
        Configure monitoring, alerts, AI predictions, and SmartLab system
        preferences.
      </p>


      {/* =====================================================
          SYSTEM STATUS
      ====================================================== */}

      <section
        className="panel"
        style={{
          marginTop: "25px",
          overflow: "hidden",
        }}
      >
        <div
          className="panel-header"
          style={{
            padding: "20px 22px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <div className="panel-label">
              SYSTEM STATUS
            </div>

            <h2>
              SmartLab Configuration
            </h2>
          </div>

          <div className="system-status">
            <span className="status-dot" />
            System Online
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(3, minmax(0, 1fr))",
            gap: "15px",
            padding: "20px 22px 22px",
          }}
        >

          {/* BACKEND */}

          <div
            style={{
              padding: "15px",
              background: "#0d2133",
              border: "1px solid var(--border)",
              borderRadius: "9px",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                color: "var(--muted)",
                marginBottom: "6px",
              }}
            >
              BACKEND
            </div>

            <div
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "var(--green)",
              }}
            >
              Connected
            </div>
          </div>


          {/* MONITORING AGENT */}

          <div
            style={{
              padding: "15px",
              background: "#0d2133",
              border: "1px solid var(--border)",
              borderRadius: "9px",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                color: "var(--muted)",
                marginBottom: "6px",
              }}
            >
              MONITORING AGENT
            </div>

            <div
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: monitoringEnabled
                  ? "var(--green)"
                  : "var(--red)",
              }}
            >
              {monitoringEnabled ? "Active" : "Paused"}
            </div>
          </div>


          {/* AI ENGINE */}

          <div
            style={{
              padding: "15px",
              background: "#0d2133",
              border: "1px solid var(--border)",
              borderRadius: "9px",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                color: "var(--muted)",
                marginBottom: "6px",
              }}
            >
              AI ENGINE
            </div>

            <div
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: aiPredictions
                  ? "var(--cyan)"
                  : "var(--muted)",
              }}
            >
              {aiPredictions ? "Ready" : "Disabled"}
            </div>
          </div>

        </div>
      </section>


      {/* =====================================================
          MONITORING SETTINGS
      ====================================================== */}

      <section
        className="panel"
        style={{
          marginTop: "20px",
          overflow: "hidden",
        }}
      >

        <div
          className="panel-header"
          style={{
            padding: "20px 22px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <div className="panel-label">
              MONITORING
            </div>

            <h2>
              Monitoring Settings
            </h2>
          </div>
        </div>


        <div style={{ padding: "22px" }}>

          {/* REFRESH INTERVAL */}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              paddingBottom: "20px",
              borderBottom: "1px solid var(--border)",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                Data Refresh Interval
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "5px",
                }}
              >
                Frequency at which computer monitoring data is refreshed.
              </div>
            </div>

            <select
              value={refreshInterval}
              onChange={(e) =>
                setRefreshInterval(e.target.value)
              }
              style={{
                width: "130px",
                padding: "10px 12px",
                borderRadius: "7px",
                border: "1px solid var(--border)",
                background: "#071421",
                color: "var(--text)",
                outline: "none",
                fontSize: "12px",
                flexShrink: 0,
              }}
            >
              <option value="3">3 seconds</option>
              <option value="5">5 seconds</option>
              <option value="10">10 seconds</option>
              <option value="30">30 seconds</option>
              <option value="60">1 minute</option>
            </select>

          </div>


          {/* MONITORING STATUS */}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              paddingTop: "20px",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                Real-Time Monitoring
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "5px",
                }}
              >
                Continuously monitor connected laboratory computers.
              </div>
            </div>

            <Toggle
              enabled={monitoringEnabled}
              onChange={() =>
                setMonitoringEnabled(
                  !monitoringEnabled
                )
              }
              label="Toggle real-time monitoring"
            />

          </div>

        </div>
      </section>


      {/* =====================================================
          ALERT SETTINGS
      ====================================================== */}

      <section
        className="panel"
        style={{
          marginTop: "20px",
          overflow: "hidden",
        }}
      >

        <div
          className="panel-header"
          style={{
            padding: "20px 22px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <div className="panel-label">
              ALERT MANAGEMENT
            </div>

            <h2>
              Alert Thresholds
            </h2>
          </div>
        </div>


        <div style={{ padding: "22px" }}>

          {/* CPU */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 130px",
              alignItems: "center",
              gap: "20px",
              paddingBottom: "18px",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                CPU Usage Threshold
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "4px",
                }}
              >
                Trigger an alert when CPU usage exceeds this value.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "7px",
              }}
            >

              <input
                type="number"
                min="1"
                max="100"
                value={cpuThreshold}
                onChange={handleThresholdChange(
                  setCpuThreshold
                )}
                style={{
                  width: "90px",
                  padding: "10px 12px",
                  borderRadius: "7px",
                  border: "1px solid var(--border)",
                  background: "#071421",
                  color: "var(--text)",
                  outline: "none",
                  fontSize: "12px",
                }}
              />

              <span style={{ color: "var(--muted)" }}>
                %
              </span>

            </div>
          </div>


          {/* RAM */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 130px",
              alignItems: "center",
              gap: "20px",
              padding: "18px 0",
              borderTop: "1px solid var(--border)",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                RAM Usage Threshold
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "4px",
                }}
              >
                Trigger an alert when memory usage exceeds this value.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "7px",
              }}
            >

              <input
                type="number"
                min="1"
                max="100"
                value={ramThreshold}
                onChange={handleThresholdChange(
                  setRamThreshold
                )}
                style={{
                  width: "90px",
                  padding: "10px 12px",
                  borderRadius: "7px",
                  border: "1px solid var(--border)",
                  background: "#071421",
                  color: "var(--text)",
                  outline: "none",
                  fontSize: "12px",
                }}
              />

              <span style={{ color: "var(--muted)" }}>
                %
              </span>

            </div>
          </div>


          {/* DISK */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 130px",
              alignItems: "center",
              gap: "20px",
              paddingTop: "18px",
              borderTop: "1px solid var(--border)",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                Disk Usage Threshold
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "4px",
                }}
              >
                Trigger an alert when disk usage exceeds this value.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "7px",
              }}
            >

              <input
                type="number"
                min="1"
                max="100"
                value={diskThreshold}
                onChange={handleThresholdChange(
                  setDiskThreshold
                )}
                style={{
                  width: "90px",
                  padding: "10px 12px",
                  borderRadius: "7px",
                  border: "1px solid var(--border)",
                  background: "#071421",
                  color: "var(--text)",
                  outline: "none",
                  fontSize: "12px",
                }}
              />

              <span style={{ color: "var(--muted)" }}>
                %
              </span>

            </div>
          </div>

        </div>
      </section>


      {/* =====================================================
          AI SETTINGS
      ====================================================== */}

      <section
        className="panel"
        style={{
          marginTop: "20px",
          overflow: "hidden",
        }}
      >

        <div
          className="panel-header"
          style={{
            padding: "20px 22px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <div className="panel-label">
              ARTIFICIAL INTELLIGENCE
            </div>

            <h2>
              AI & Prediction Settings
            </h2>
          </div>
        </div>


        <div style={{ padding: "22px" }}>

          {/* AI PREDICTIONS */}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              paddingBottom: "20px",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                Predictive Analysis
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "5px",
                }}
              >
                Enable AI-based analysis of computer resource behavior.
              </div>
            </div>

            <Toggle
              enabled={aiPredictions}
              onChange={() =>
                setAiPredictions(!aiPredictions)
              }
              label="Toggle predictive analysis"
            />

          </div>


          {/* CRITICAL ALERTS */}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              padding: "20px 0",
              borderTop: "1px solid var(--border)",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                Critical Alert Notifications
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "5px",
                }}
              >
                Receive notifications for critical system conditions.
              </div>
            </div>

            <Toggle
              enabled={criticalAlerts}
              onChange={() =>
                setCriticalAlerts(!criticalAlerts)
              }
              label="Toggle critical alerts"
            />

          </div>


          {/* GENERAL NOTIFICATIONS */}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              paddingTop: "20px",
              borderTop: "1px solid var(--border)",
            }}
          >

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "var(--text)",
                }}
              >
                System Notifications
              </div>

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginTop: "5px",
                }}
              >
                Enable general SmartLab system notifications.
              </div>
            </div>

            <Toggle
              enabled={notifications}
              onChange={() =>
                setNotifications(!notifications)
              }
              label="Toggle system notifications"
            />

          </div>

        </div>
      </section>


      {/* =====================================================
          SAVE / RESET STATUS
      ====================================================== */}

      {(saved || resetMessage) && (
        <div
          style={{
            marginTop: "15px",
            padding: "11px 15px",
            borderRadius: "8px",
            border: "1px solid var(--border)",
            background: "#0d2133",
            color: saved
              ? "var(--green)"
              : "var(--cyan)",
            fontSize: "12px",
            textAlign: "right",
          }}
        >
          {saved
            ? "✓ Settings saved successfully."
            : "↻ Settings restored to default values."}
        </div>
      )}


      {/* =====================================================
          ACTIONS
      ====================================================== */}

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: "12px",
          marginTop: "20px",
          paddingBottom: "20px",
        }}
      >

        <button
          type="button"
          onClick={handleReset}
          style={{
            padding: "11px 18px",
            borderRadius: "8px",
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--muted)",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          Reset
        </button>


        <button
          type="button"
          onClick={handleSave}
          style={{
            padding: "11px 20px",
            borderRadius: "8px",
            border: "none",
            background: "var(--cyan)",
            color: "#071421",
            fontSize: "12px",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          {saved
            ? "Changes Saved ✓"
            : "Save Changes"}
        </button>

      </div>

    </main>
  );
}

export default Settings;