import React, { useMemo } from "react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts";

function LiveChart({ data = [], dataKey, label }) {
  const chartData = useMemo(() => {
    return [...data]
      .filter((item) => item && item.timestamp)
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() -
          new Date(b.timestamp).getTime()
      )
      .map((item) => {
        const timestamp = new Date(item.timestamp);

        return {
          timestamp: timestamp.getTime(),

          time: timestamp.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
          }),

          value: Number(item[dataKey] ?? 0)
        };
      });
  }, [data, dataKey]);

  return (
    <div className="live-chart">
      <ResponsiveContainer width="100%" height={155}>
        <LineChart
          data={chartData}
          margin={{
            top: 8,
            right: 10,
            left: -20,
            bottom: 0
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#17344a"
          />

          <XAxis
            dataKey="timestamp"
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tickFormatter={(value) =>
              new Date(value).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
              })
            }
            tick={{
              fill: "#617c8f",
              fontSize: 9
            }}
            axisLine={{
              stroke: "#17344a"
            }}
            tickLine={false}
          />

          <YAxis
            domain={[0, 100]}
            tick={{
              fill: "#617c8f",
              fontSize: 9
            }}
            axisLine={{
              stroke: "#17344a"
            }}
            tickLine={false}
          />

          <Tooltip
            labelFormatter={(value) =>
              new Date(value).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
              })
            }
            contentStyle={{
              background: "#0a1b2b",
              border: "1px solid #183a52",
              borderRadius: "7px",
              color: "#f5f7fa",
              fontSize: "11px"
            }}
            formatter={(value) => [
              `${Number(value).toFixed(1)}%`,
              label
            ]}
          />

          <Line
            type="monotone"
            dataKey="value"
            stroke="#27d9d0"
            strokeWidth={2}
            dot={false}
            activeDot={{
              r: 4
            }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default LiveChart;