import React from "react";

function PCNode({ pc, onClick }) {

  const status =
    pc.status?.toLowerCase() || "offline";

  return (
    <button
      className={`pc-node ${status}`}
      onClick={() => onClick(pc)}
      type="button"
    >

      <div className="pc-screen">

        <div></div>

      </div>

      <strong>
        {pc.hostname || pc.computer_id}
      </strong>

      <span>
        {pc.last_health_score ?? 0}%
      </span>

      <div className="pc-status">

        <span className="status-dot"></span>

        {status}

      </div>

    </button>
  );
}

export default PCNode;