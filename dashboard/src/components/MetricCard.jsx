import React from "react";

function MetricCard({
  title,
  value,
  subtitle,
  type = "cyan",
  icon = "●"
}) {

  return (
    <div className={`metric-card ${type}`}>

      <div className="metric-top">

        <div className="metric-icon">
          {icon}
        </div>

      </div>

      <div className="metric-value">
        {value}
      </div>

      <div className="metric-title">
        {title}
      </div>

      {subtitle && (
        <div className="metric-subtitle">
          {subtitle}
        </div>
      )}

    </div>
  );
}

export default MetricCard;