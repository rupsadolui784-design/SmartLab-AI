import React, { useEffect, useMemo, useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

function Computers() {
  const [computers, setComputers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* =========================================================
     FETCH LIVE COMPUTER DATA
  ========================================================= */

  useEffect(() => {
    let mounted = true;

    async function loadComputers() {
      try {
        const response = await fetch(
          `${API_BASE}/api/computers`
        );

        if (!response.ok) {
          throw new Error(
            "Unable to load laboratory computers."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid computer data received from server."
          );
        }

        /*
          Fetch latest metrics for every computer.
        */

        const computersWithMetrics =
          await Promise.all(
            data.map(async (computer) => {
              let latestMetric = null;

              try {
                const metricResponse =
                  await fetch(
                    `${API_BASE}/api/computers/${encodeURIComponent(
                      computer.computer_id
                    )}/metrics`
                  );

                if (metricResponse.ok) {
                  const metrics =
                    await metricResponse.json();

                  if (
                    Array.isArray(metrics) &&
                    metrics.length > 0
                  ) {
                    /*
                      Backend normally returns metrics
                      ordered by time. We still sort here
                      to make sure the newest one is used.
                    */

                    latestMetric =
                      [...metrics].sort(
                        (a, b) =>
                          new Date(
                            b.timestamp
                          ) -
                          new Date(
                            a.timestamp
                          )
                      )[0];
                  }
                }
              } catch (metricError) {
                console.error(
                  `Unable to load metrics for ${computer.computer_id}:`,
                  metricError
                );
              }

              /*
                Normalize backend status.
              */

              const backendStatus =
                String(
                  computer.status || ""
                ).toLowerCase();

              const isOffline =
                backendStatus === "offline";

              const displayStatus =
                isOffline
                  ? "Offline"
                  : "Online";

              /*
                Latest resource values.
              */

              const cpu = Number(
                latestMetric?.cpu_percent ??
                  0
              );

              const ram = Number(
                latestMetric?.ram_percent ??
                  0
              );

              const disk = Number(
                latestMetric?.disk_percent ??
                  0
              );

              const health =
                Number(
                  computer.last_health_score ??
                    latestMetric?.health_score ??
                    0
                );

              /*
                Format uptime.
              */

              const uptimeHours = Number(
                latestMetric?.uptime_hours ??
                  0
              );

              let uptime = "—";

              if (
                !isOffline &&
                uptimeHours > 0
              ) {
                const totalHours =
                  Math.floor(uptimeHours);

                const days =
                  Math.floor(
                    totalHours / 24
                  );

                const hours =
                  totalHours % 24;

                if (days > 0) {
                  uptime = `${days}d ${hours}h`;
                } else {
                  uptime = `${hours}h`;
                }
              }

              return {
                id:
                  computer.computer_id ||
                  computer.id,

                name:
                  computer.hostname ||
                  computer.computer_id ||
                  "Unknown Computer",

                status: displayStatus,

                cpu: Math.max(
                  0,
                  Math.min(100, cpu)
                ),

                ram: Math.max(
                  0,
                  Math.min(100, ram)
                ),

                disk: Math.max(
                  0,
                  Math.min(100, disk)
                ),

                network:
                  isOffline
                    ? "Disconnected"
                    : "Connected",

                uptime,

                health: Math.max(
                  0,
                  Math.min(100, health)
                ),
              };
            })
          );

        if (mounted) {
          setComputers(
            computersWithMetrics
          );
          setError("");
          setLoading(false);
        }
      } catch (fetchError) {
        console.error(
          "Computer loading error:",
          fetchError
        );

        if (mounted) {
          setError(
            fetchError.message ||
              "Unable to connect to SmartLab AI."
          );
          setLoading(false);
        }
      }
    }

    loadComputers();

    /*
      Refresh every 5 seconds so the page follows
      the simulator/backend.
    */

    const interval = setInterval(
      loadComputers,
      5000
    );

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  /* =========================================================
     FILTER + SORT COMPUTERS
  ========================================================= */

  const filteredComputers = useMemo(() => {
    return computers
      .filter((computer) => {
        const query =
          search.trim().toLowerCase();

        const computerId = String(
          computer.id || ""
        ).toLowerCase();

        const computerName = String(
          computer.name || ""
        ).toLowerCase();

        const matchesSearch =
          computerId.includes(query) ||
          computerName.includes(query);

        const status =
          computer.status === "Offline"
            ? "Offline"
            : "Online";

        const matchesStatus =
          statusFilter === "All" ||
          status === statusFilter;

        return (
          matchesSearch &&
          matchesStatus
        );
      })
      .sort((a, b) => {
        const statusA =
          a.status === "Offline"
            ? "offline"
            : "online";

        const statusB =
          b.status === "Offline"
            ? "offline"
            : "online";

        const healthA = a.health || 0;
        const healthB = b.health || 0;

        const getPriority = (
          status,
          health
        ) => {
          /*
            Offline computers go last.
          */

          if (status === "offline") {
            return 4;
          }

          /*
            Critical
          */

          if (
            health > 0 &&
            health < 60
          ) {
            return 1;
          }

          /*
            Warning
          */

          if (
            health >= 60 &&
            health < 80
          ) {
            return 2;
          }

          /*
            Healthy
          */

          return 3;
        };

        const priorityA =
          getPriority(
            statusA,
            healthA
          );

        const priorityB =
          getPriority(
            statusB,
            healthB
          );

        /*
          First sort by severity.
        */

        if (
          priorityA !== priorityB
        ) {
          return (
            priorityA - priorityB
          );
        }

        /*
          Within the same severity,
          lower health comes first.
        */

        if (
          healthA > 0 &&
          healthB > 0 &&
          healthA !== healthB
        ) {
          return (
            healthA - healthB
          );
        }

        /*
          Finally sort alphabetically.
        */

        return String(
          a.name || a.id
        ).localeCompare(
          String(
            b.name || b.id
          )
        );
      });
  }, [
    computers,
    search,
    statusFilter,
  ]);

  /* =========================================================
     SUMMARY VALUES
  ========================================================= */

  const totalComputers =
    computers.length;

  const onlineComputers =
    computers.filter(
      (computer) =>
        computer.status === "Online"
    ).length;

  const offlineComputers =
    computers.filter(
      (computer) =>
        computer.status === "Offline"
    ).length;

  const criticalComputers =
    computers.filter(
      (computer) =>
        computer.health > 0 &&
        computer.health < 70
    ).length;

  /* =========================================================
     COLOR HELPERS
  ========================================================= */

  const getHealthColor = (
    health
  ) => {
    if (health >= 85) {
      return "var(--green)";
    }

    if (health >= 70) {
      return "var(--yellow)";
    }

    return "var(--red)";
  };

  const getUsageColor = (
    value
  ) => {
    if (value >= 80) {
      return "var(--red)";
    }

    if (value >= 60) {
      return "var(--yellow)";
    }

    return "var(--cyan)";
  };

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <main className="page-content">

      {/* =====================================================
          PAGE HEADER
      ===================================================== */}

      <p className="eyebrow">
        SYSTEM MANAGEMENT
      </p>

      <h1>
        Computers
      </h1>

      <p className="welcome-text">
        Monitor and manage all laboratory computers.
      </p>


      {/* =====================================================
          SUMMARY CARDS
      ===================================================== */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(4, minmax(0, 1fr))",
          gap: "15px",
          marginTop: "25px",
          marginBottom: "20px",
        }}
      >

        {/* TOTAL COMPUTERS */}

        <div
          className="metric-card"
          style={{
            background:
              "rgba(39, 217, 208, 0.05)",
            border:
              "1px solid rgba(39, 217, 208, 0.30)",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div className="metric-title">
            TOTAL COMPUTERS
          </div>

          <div
            className="metric-value"
            style={{
              color: "var(--cyan)",
              marginTop: "8px",
            }}
          >
            {totalComputers}
          </div>

          <div className="metric-subtitle">
            Registered in laboratory
          </div>
        </div>


        {/* ONLINE */}

        <div
          className="metric-card"
          style={{
            background:
              onlineComputers === 0
                ? "rgba(255, 92, 92, 0.07)"
                : "rgba(50, 213, 131, 0.06)",

            border:
              onlineComputers === 0
                ? "1px solid rgba(255, 92, 92, 0.35)"
                : "1px solid rgba(50, 213, 131, 0.30)",

            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div className="metric-title">
            ONLINE
          </div>

          <div
            className="metric-value"
            style={{
              color:
                onlineComputers === 0
                  ? "var(--red)"
                  : "var(--green)",
              marginTop: "8px",
            }}
          >
            {onlineComputers}
          </div>

          <div className="metric-subtitle">
            Currently active
          </div>
        </div>


        {/* OFFLINE */}

        <div
          className="metric-card"
          style={{
            background:
              offlineComputers === 0
                ? "rgba(50, 213, 131, 0.06)"
                : offlineComputers <= 2
                ? "rgba(245, 185, 66, 0.07)"
                : "rgba(255, 92, 92, 0.07)",

            border:
              offlineComputers === 0
                ? "1px solid rgba(50, 213, 131, 0.30)"
                : offlineComputers <= 2
                ? "1px solid rgba(245, 185, 66, 0.35)"
                : "1px solid rgba(255, 92, 92, 0.35)",

            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div className="metric-title">
            OFFLINE
          </div>

          <div
            className="metric-value"
            style={{
              color:
                offlineComputers === 0
                  ? "var(--green)"
                  : offlineComputers <= 2
                  ? "var(--yellow)"
                  : "var(--red)",
              marginTop: "8px",
            }}
          >
            {offlineComputers}
          </div>

          <div className="metric-subtitle">
            Not responding
          </div>
        </div>


        {/* CRITICAL */}

        <div
          className="metric-card"
          style={{
            background:
              criticalComputers === 0
                ? "rgba(50, 213, 131, 0.06)"
                : criticalComputers <= 2
                ? "rgba(245, 185, 66, 0.07)"
                : "rgba(255, 92, 92, 0.07)",

            border:
              criticalComputers === 0
                ? "1px solid rgba(50, 213, 131, 0.30)"
                : criticalComputers <= 2
                ? "1px solid rgba(245, 185, 66, 0.35)"
                : "1px solid rgba(255, 92, 92, 0.35)",

            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div className="metric-title">
            CRITICAL
          </div>

          <div
            className="metric-value"
            style={{
              color:
                criticalComputers === 0
                  ? "var(--green)"
                  : criticalComputers <= 2
                  ? "var(--yellow)"
                  : "var(--red)",
              marginTop: "8px",
            }}
          >
            {criticalComputers}
          </div>

          <div className="metric-subtitle">
            Require attention
          </div>
        </div>

      </div>


      {/* =====================================================
          COMPUTER MANAGEMENT PANEL
      ===================================================== */}

      <section
        className="panel"
        style={{
          marginTop: "15px",
          overflow: "hidden",
        }}
      >

        {/* PANEL HEADER */}

        <div
          className="panel-header"
          style={{
            padding: "18px",
            borderBottom:
              "1px solid var(--border)",
          }}
        >
          <div>
            <div className="panel-label">
              LABORATORY SYSTEMS
            </div>

            <h2>
              Computer Inventory
            </h2>
          </div>

          <div
            style={{
              fontSize: "12px",
              color: "var(--muted)",
            }}
          >
            {filteredComputers.length} of{" "}
            {totalComputers} computers
          </div>
        </div>


        {/* SEARCH + FILTER */}

        <div
          style={{
            display: "flex",
            gap: "12px",
            padding: "18px",
            borderBottom:
              "1px solid var(--border)",
            flexWrap: "wrap",
          }}
        >
          <input
            type="text"
            placeholder="Search computer..."
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            style={{
              flex: "1 1 280px",
              minWidth: 0,
              padding: "11px 14px",
              borderRadius: "8px",
              border:
                "1px solid var(--border)",
              background: "#071421",
              color: "var(--text)",
              outline: "none",
              fontSize: "13px",
            }}
          />

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value
              )
            }
            style={{
              padding: "11px 14px",
              borderRadius: "8px",
              border:
                "1px solid var(--border)",
              background: "#071421",
              color: "var(--text)",
              outline: "none",
              fontSize: "13px",
              minWidth: "130px",
            }}
          >
            <option value="All">
              All Status
            </option>

            <option value="Online">
              Online
            </option>

            <option value="Offline">
              Offline
            </option>
          </select>
        </div>


        {/* ===================================================
            LOADING
        =================================================== */}

        {loading && (
          <div
            style={{
              textAlign: "center",
              padding: "45px 20px",
              color: "var(--muted)",
              fontSize: "13px",
            }}
          >
            Loading laboratory computers...
          </div>
        )}


        {/* ===================================================
            ERROR
        =================================================== */}

        {!loading && error && (
          <div
            style={{
              textAlign: "center",
              padding: "45px 20px",
              color: "var(--red)",
              fontSize: "13px",
            }}
          >
            {error}
          </div>
        )}


        {/* ===================================================
            COMPUTER LIST
        =================================================== */}

        {!loading && !error && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(2, minmax(0, 1fr))",
              gap: "15px",
              padding:
                "20px 22px 22px",
            }}
          >

            {filteredComputers.map(
              (computer) => (

                <div
                  key={computer.id}
                  style={{
                    background: "#0d2133",
                    border:
                      "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "18px",
                    minWidth: 0,
                  }}
                >

                  {/* COMPUTER TITLE */}

                  <div
                    style={{
                      display: "flex",
                      justifyContent:
                        "space-between",
                      alignItems:
                        "flex-start",
                      gap: "12px",
                      marginBottom:
                        "18px",
                    }}
                  >

                    <div
                      style={{
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: "600",
                          color:
                            "var(--text)",
                        }}
                      >
                        {computer.name}
                      </div>

                    </div>


                    {/* STATUS BADGE */}

                    <div
                      style={{
                        display: "flex",
                        alignItems:
                          "center",
                        gap: "6px",
                        padding:
                          "5px 9px",
                        borderRadius:
                          "20px",

                        background:
                          computer.status ===
                          "Online"
                            ? "rgba(50,213,131,0.10)"
                            : "rgba(255,92,92,0.10)",

                        color:
                          computer.status ===
                          "Online"
                            ? "var(--green)"
                            : "var(--red)",

                        fontSize: "11px",
                        fontWeight: "600",
                        whiteSpace:
                          "nowrap",
                      }}
                    >
                      <span
                        style={{
                          width: "6px",
                          height: "6px",
                          borderRadius:
                            "50%",

                          background:
                            computer.status ===
                            "Online"
                              ? "var(--green)"
                              : "var(--red)",
                        }}
                      />

                      {computer.status}
                    </div>

                  </div>


                  {/* RESOURCE METRICS */}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(3, minmax(0, 1fr))",
                      gap: "12px",
                    }}
                  >

                    {/* CPU */}

                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color:
                            "var(--muted)",
                          marginBottom:
                            "5px",
                        }}
                      >
                        CPU
                      </div>

                      <div
                        style={{
                          fontSize: "17px",
                          fontWeight: "600",
                          color:
                            getUsageColor(
                              computer.cpu
                            ),
                        }}
                      >
                        {Math.round(
                          computer.cpu
                        )}
                        %
                      </div>

                      <div
                        style={{
                          height: "4px",
                          background:
                            "#071421",
                          borderRadius:
                            "4px",
                          marginTop: "7px",
                          overflow:
                            "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${computer.cpu}%`,
                            height: "100%",
                            background:
                              getUsageColor(
                                computer.cpu
                              ),
                            borderRadius:
                              "4px",
                          }}
                        />
                      </div>
                    </div>


                    {/* RAM */}

                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color:
                            "var(--muted)",
                          marginBottom:
                            "5px",
                        }}
                      >
                        RAM
                      </div>

                      <div
                        style={{
                          fontSize: "17px",
                          fontWeight: "600",
                          color:
                            getUsageColor(
                              computer.ram
                            ),
                        }}
                      >
                        {Math.round(
                          computer.ram
                        )}
                        %
                      </div>

                      <div
                        style={{
                          height: "4px",
                          background:
                            "#071421",
                          borderRadius:
                            "4px",
                          marginTop: "7px",
                          overflow:
                            "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${computer.ram}%`,
                            height: "100%",
                            background:
                              getUsageColor(
                                computer.ram
                              ),
                            borderRadius:
                              "4px",
                          }}
                        />
                      </div>
                    </div>


                    {/* DISK */}

                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color:
                            "var(--muted)",
                          marginBottom:
                            "5px",
                        }}
                      >
                        DISK
                      </div>

                      <div
                        style={{
                          fontSize: "17px",
                          fontWeight: "600",
                          color:
                            getUsageColor(
                              computer.disk
                            ),
                        }}
                      >
                        {Math.round(
                          computer.disk
                        )}
                        %
                      </div>

                      <div
                        style={{
                          height: "4px",
                          background:
                            "#071421",
                          borderRadius:
                            "4px",
                          marginTop: "7px",
                          overflow:
                            "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${computer.disk}%`,
                            height: "100%",
                            background:
                              getUsageColor(
                                computer.disk
                              ),
                            borderRadius:
                              "4px",
                          }}
                        />
                      </div>
                    </div>

                  </div>


                  {/* DETAILS */}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "1fr 1fr",
                      gap: "12px",
                      marginTop: "18px",
                      paddingTop: "15px",
                      borderTop:
                        "1px solid var(--border)",
                    }}
                  >

                    {/* NETWORK */}

                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color:
                            "var(--muted)",
                          marginBottom:
                            "4px",
                        }}
                      >
                        NETWORK
                      </div>

                      <div
                        style={{
                          fontSize: "12px",
                          color:
                            computer.network ===
                            "Connected"
                              ? "var(--green)"
                              : "var(--red)",
                        }}
                      >
                        {computer.network}
                      </div>
                    </div>


                    {/* UPTIME */}

                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color:
                            "var(--muted)",
                          marginBottom:
                            "4px",
                        }}
                      >
                        UPTIME
                      </div>

                      <div
                        style={{
                          fontSize: "12px",
                          color:
                            "var(--text)",
                        }}
                      >
                        {computer.uptime}
                      </div>
                    </div>

                  </div>


                  {/* HEALTH */}

                  <div
                    style={{
                      display: "flex",
                      justifyContent:
                        "space-between",
                      alignItems:
                        "center",
                      marginTop: "16px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "11px",
                        color:
                          "var(--muted)",
                      }}
                    >
                      SYSTEM HEALTH
                    </span>

                    <span
                      style={{
                        fontSize: "13px",
                        fontWeight: "600",
                        color:
                          getHealthColor(
                            computer.health
                          ),
                      }}
                    >
                      {computer.health > 0
                        ? `${Math.round(
                            computer.health
                          )}%`
                        : "Unavailable"}
                    </span>
                  </div>

                </div>
              )
            )}


            {/* NO RESULTS */}

            {filteredComputers.length ===
              0 && (
              <div
                style={{
                  gridColumn:
                    "1 / -1",
                  textAlign:
                    "center",
                  padding:
                    "45px 20px",
                  color:
                    "var(--muted)",
                }}
              >
                No computers found.
              </div>
            )}

          </div>
        )}

      </section>

    </main>
  );
}

export default Computers;