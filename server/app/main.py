from fastapi.responses import FileResponse

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, Spacer, HRFlowable

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import json
import uuid

from .gemini_routes import router as gemini_router

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import (
    getSampleStyleSheet,
    ParagraphStyle
)
from reportlab.lib.enums import TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle
)

import subprocess
import sys
import time
from pathlib import Path
import os

from datetime import datetime, timedelta

from fastapi import (
    FastAPI,
    Depends,
    HTTPException
)

from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy.orm import Session
from sqlalchemy import desc

from .database import (
    Base,
    engine,
    SessionLocal
)


from .models import (
    Computer,
    Metric,
    Software,
    IssueReport,
    Alert,
    ComputerIncident,
    SystemEvent
)

from .schemas import (
    MetricsPayload,
    IssueReportCreate,
    IssueReportStatusUpdate,
    MonitoringStartRequest,
    SystemEventCreate,
    IncidentUpdateRequest
)

from .health import analyze

from .auth_routes import router as auth_router


# =========================================================
# DATABASE
# =========================================================

Base.metadata.create_all(
    bind=engine
)


# =========================================================
# FASTAPI
# =========================================================

app = FastAPI(
    title="SmartLab AI API",
    version="1.0"
)

app.include_router(gemini_router)


# =========================================================
# CURRENT MONITORING MODE
# =========================================================

current_monitoring_mode = "real"


# =========================================================
# SIMULATOR PROCESS
# =========================================================

simulator_process = None


# =========================================================
# AUTHENTICATION ROUTES
# =========================================================

app.include_router(
    auth_router
)


# =========================================================
# CORS
# =========================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# DATABASE DEPENDENCY
# =========================================================

def get_db():

    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()



# =========================================================
# INCIDENT CREATION HELPER
# =========================================================

def create_incident(
    db,
    computer_id,
    incident_type,
    title,
    description,
    severity="Warning",
    confidence="unknown",
    started_at=None
):
    active_statuses = [
        "Open",
        "Acknowledged",
        "Investigating"
    ]

    existing = (
        db.query(ComputerIncident)
        .filter(
            ComputerIncident.computer_id == computer_id,
            ComputerIncident.incident_type == incident_type,
            ComputerIncident.status.in_(active_statuses)
        )
        .order_by(desc(ComputerIncident.detected_at))
        .first()
    )

    if existing:
        return existing, False

    now = datetime.utcnow()

    incident = ComputerIncident(
        incident_id=(
            f"INC-{now.strftime('%Y%m%d%H%M%S')}-"
            f"{uuid.uuid4().hex[:6].upper()}"
        ),
        computer_id=computer_id,
        incident_type=incident_type,
        title=title,
        description=description,
        severity=severity,
        confidence=confidence,
        status="Open",
        detected_at=now,
        started_at=started_at or now,
        last_updated=now
    )

    db.add(incident)
    db.flush()

    # Create one active alert for this incident.
    active_alert = (
        db.query(Alert)
        .filter(
            Alert.computer_id == computer_id,
            Alert.type == title,
            Alert.status == "Active"
        )
        .first()
    )

    if active_alert is None:
        db.add(
            Alert(
                alert_id=(
                    f"ALT-{now.strftime('%Y%m%d%H%M%S%f')}"
                ),
                computer_id=computer_id,
                type=title,
                message=description,
                severity=severity,
                status="Active",
                value=confidence,
                created_at=now
            )
        )

    return incident, True


# =========================================================
# SHARED MODE HELPERS
# =========================================================

def matches_monitoring_mode(computer_id: str, mode: str) -> bool:
    if not computer_id:
        return False

    computer_id = str(computer_id).strip().upper()
    mode = str(mode).strip().lower()

    is_simulated = computer_id.startswith("SIM-PC-")

    if mode == "simulator":
        return is_simulated

    if mode == "real":
        return not is_simulated

    return False


def filter_by_monitoring_mode(items, computer_id_getter, mode: str):
    return [
        item for item in items
        if matches_monitoring_mode(computer_id_getter(item), mode)
    ]


# =========================================================
# ROOT
# =========================================================

@app.get("/")
def root():

    return {
        "project": "SmartLab AI",
        "status": "running"
    }


# =========================================================
# RECEIVE COMPUTER METRICS
# =========================================================

@app.post("/api/metrics")
def receive_metrics(
    payload: MetricsPayload,
    db: Session = Depends(get_db)
):

    # -----------------------------------------------------
    # GET RECENT HISTORY
    # -----------------------------------------------------

    historical_rows = (
        db.query(Metric)
        .filter(
            Metric.computer_id ==
            payload.computer_id
        )
        .order_by(
            desc(Metric.timestamp)
        )
        .limit(100)
        .all()
    )

    history = [
        {
            "cpu_percent": row.cpu_percent,
            "ram_percent": row.ram_percent,
            "disk_percent": row.disk_percent,
        }
        for row in reversed(
            historical_rows
        )
    ]


    # -----------------------------------------------------
    # CURRENT READING
    # -----------------------------------------------------

    current_reading = {

        "cpu_percent":
            payload.cpu_percent,

        "ram_percent":
            payload.ram_percent,

        "disk_percent":
            payload.disk_percent,

    }


    # -----------------------------------------------------
    # COMBINE HISTORY
    # -----------------------------------------------------

    analysis_history = (

        history +
        [current_reading]

    )


    # -----------------------------------------------------
    # AI ANALYSIS
    # -----------------------------------------------------

    analysis = analyze(

        payload.cpu_percent,

        payload.ram_percent,

        payload.disk_percent,

        analysis_history

    )


    score = analysis[
        "health_score"
    ]

    anomaly = analysis[
        "anomaly_score"
    ]

    recommendation = analysis[
        "recommendation"
    ]


    # =====================================================
    # FIND COMPUTER
    # =====================================================

    computer = (

        db.query(Computer)

        .filter(
            Computer.computer_id ==
            payload.computer_id
        )

        .first()

    )


    now = datetime.utcnow()


    # -----------------------------------------------------
    # DETECT A POSSIBLE OPERATING-SYSTEM RESTART
    # -----------------------------------------------------

    previous_metric = (
        historical_rows[0]
        if historical_rows
        else None
    )

    if (
        previous_metric is not None
        and previous_metric.uptime_hours is not None
        and payload.uptime_hours is not None
        and previous_metric.uptime_hours > 0.2
        and payload.uptime_hours + 0.1
            < previous_metric.uptime_hours
    ):
        event = SystemEvent(
            event_key=(
                f"uptime-reset-{payload.computer_id}-"
                f"{now.strftime('%Y%m%d%H%M%S%f')}"
            ),
            computer_id=payload.computer_id,
            event_type="restart_detected",
            source="uptime_comparison",
            message=(
                "Operating-system uptime dropped between "
                "successive metric reports. A restart is "
                "possible; the cause is not confirmed."
            ),
            classification="suspected",
            confidence="medium",
            occurred_at=now,
            received_at=now,
            evidence=json.dumps({
                "previous_uptime_hours":
                    previous_metric.uptime_hours,
                "current_uptime_hours":
                    payload.uptime_hours
            })
        )

        db.add(event)
        db.flush()

        incident, _ = create_incident(
            db=db,
            computer_id=payload.computer_id,
            incident_type="restart_detected",
            title="Operating-system restart detected",
            description=(
                "A drop in reported uptime suggests that "
                "the operating system restarted. This alone "
                "cannot establish whether the restart was "
                "planned or unexpected."
            ),
            severity="Warning",
            confidence="medium",
            started_at=now
        )

        event.incident_id = incident.id


    # -----------------------------------------------------
    # CREATE COMPUTER IF IT DOES NOT EXIST
    # -----------------------------------------------------

    if computer is None:

        computer = Computer(
            computer_id =
                payload.computer_id
        )

        db.add(
            computer
        )


    # -----------------------------------------------------
    # UPDATE COMPUTER INFORMATION
    # -----------------------------------------------------

    computer.hostname = (
        payload.hostname
    )

    computer.ip_address = (
        payload.ip_address
    )

    computer.os_name = (
        payload.os_name
    )

    computer.cpu_model = (
        payload.cpu_model
    )

    computer.ram_gb = (
        payload.ram_gb
    )

    # Every successful metric request
    # updates last_seen.

    computer.last_seen = (
        now
    )

    computer.last_health_score = (
        score
    )


    # -----------------------------------------------------
    # COMPUTER HEALTH STATUS
    # -----------------------------------------------------

    computer.status = (

        "warning"

        if score < 60

        else "healthy"

    )


    # =====================================================
    # SAVE METRIC
    # =====================================================

    metric = Metric(

        computer_id =
            payload.computer_id,

        timestamp =
            now,

        cpu_percent =
            payload.cpu_percent,

        ram_percent =
            payload.ram_percent,

        disk_percent =
            payload.disk_percent,

        network_sent_mb =
            payload.network_sent_mb,

        network_recv_mb =
            payload.network_recv_mb,

        uptime_hours =
            payload.uptime_hours,

        health_score =
            score,

        anomaly_score =
            anomaly,

        recommendation =
            recommendation

    )


    db.add(
        metric
    )


    # =====================================================
    # SAVE SOFTWARE
    # =====================================================

    for item in (
        payload.software or []
    ):

        existing = (

            db.query(Software)

            .filter(

                Software.computer_id ==
                payload.computer_id,

                Software.name ==
                item.name

            )

            .first()

        )


        if existing:

            existing.version = (
                item.version
            )

            existing.collected_at = (
                now
            )

        else:

            db.add(

                Software(

                    computer_id =
                        payload.computer_id,

                    name =
                        item.name,

                    version =
                        item.version,

                    collected_at =
                        now

                )

            )


    # =====================================================
    # LIVE AI ALERT SYSTEM
    # =====================================================

    priority = str(

        analysis.get(
            "priority",
            "LOW"
        )

    ).upper()


    issue = analysis.get(

        "issue",

        "System condition detected"

    )


    reason = analysis.get(

        "reason",

        "AI monitoring detected an unusual system condition."

    )


    # -----------------------------------------------------
    # CONVERT AI PRIORITY TO ALERT SEVERITY
    # -----------------------------------------------------

    severity_map = {

        "CRITICAL":
            "Critical",

        "HIGH":
            "Critical",

        "MEDIUM":
            "Warning",

        "LOW":
            "Info"

    }


    severity = severity_map.get(

        priority,

        "Info"

    )


    # -----------------------------------------------------
    # DETERMINE ALERT TYPE
    # -----------------------------------------------------

    if payload.cpu_percent >= 85:

        alert_type = (
            "High CPU Usage"
        )

        alert_value = (
            f"{payload.cpu_percent:.0f}%"
        )


    elif payload.ram_percent >= 85:

        alert_type = (
            "High Memory Usage"
        )

        alert_value = (
            f"{payload.ram_percent:.0f}%"
        )


    elif payload.disk_percent >= 85:

        alert_type = (
            "High Disk Usage"
        )

        alert_value = (
            f"{payload.disk_percent:.0f}%"
        )


    elif priority != "LOW":

        alert_type = (

            issue or
            "AI Anomaly Detected"

        )

        alert_value = (
            f"{anomaly:.2f}"
        )


    else:

        alert_type = None

        alert_value = None


    # =====================================================
    # CREATE / MAINTAIN ACTIVE ALERT
    # =====================================================

    if alert_type is not None:

        existing_alert = (

            db.query(Alert)

            .filter(

                Alert.computer_id ==
                payload.computer_id,

                Alert.type ==
                alert_type,

                Alert.status ==
                "Active"

            )

            .first()

        )


        if existing_alert is None:

            alert = Alert(

                alert_id =
                    f"ALT-{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}",

                computer_id =
                    payload.computer_id,

                type =
                    alert_type,

                message =
                    reason,

                severity =
                    severity,

                status =
                    "Active",

                value =
                    alert_value,

                created_at =
                    now

            )

            db.add(
                alert
            )


    # =====================================================
    # RESOLVE ALERTS WHEN COMPUTER RETURNS TO NORMAL
    # =====================================================

    else:

        active_alerts = (

            db.query(Alert)

            .filter(

                Alert.computer_id ==
                payload.computer_id,

                Alert.status ==
                "Active"

            )

            .all()

        )


        for alert in active_alerts:

            alert.status = (
                "Resolved"
            )


    # =====================================================
    # COMMIT EVERYTHING
    # =====================================================

    db.commit()


    # =====================================================
    # RESPONSE
    # =====================================================

    return {

        "computer_id":
            payload.computer_id,

        "health_score":
            analysis["health_score"],

        "anomaly_score":
            analysis["anomaly_score"],

        "ai_confidence":
            analysis["ai_confidence"],

        "issue":
            analysis["issue"],

        "predicted_problem":
            analysis["predicted_problem"],

        "recommended_action":
            analysis["recommended_action"],

        "priority":
            analysis["priority"],

        "reason":
            analysis["reason"],

        "cpu_trend":
            analysis["cpu_trend"],

        "ram_trend":
            analysis["ram_trend"],

        "disk_trend":
            analysis["disk_trend"],

        "recommendation":
            analysis["recommendation"]

    }


# =========================================================
# GET COMPUTERS FOR CURRENT MONITORING MODE
# =========================================================

@app.get("/api/computers")
def get_computers(

    db: Session = Depends(get_db)

):

    # -----------------------------------------------------
    # LIVE CONNECTION TIMEOUT
    # -----------------------------------------------------

    cutoff = (

        datetime.utcnow()

        - timedelta(
            seconds=60
        )

    )


    # -----------------------------------------------------
    # GET ALL COMPUTERS
    # -----------------------------------------------------

    computers = (

        db.query(Computer)

        .all()

    )


    # -----------------------------------------------------
    # FILTER BY CURRENT MODE
    # -----------------------------------------------------

    computers = filter_by_monitoring_mode(
        computers,
        lambda computer: computer.computer_id,
        current_monitoring_mode
    )


    # -----------------------------------------------------
    # SORT
    # -----------------------------------------------------

    computers.sort(

        key=lambda computer:
            computer.computer_id

    )


    result = []


    # -----------------------------------------------------
    # REAL PC DISPLAY NUMBER
    # -----------------------------------------------------

    real_pc_number = 1


    # -----------------------------------------------------
    # BUILD RESPONSE
    # -----------------------------------------------------

    for c in computers:

        # -------------------------------------------------
        # DETERMINE LIVE CONNECTION
        # -------------------------------------------------

        if c.last_seen:

            age = (
                datetime.utcnow()
                - c.last_seen
            )

            if age.total_seconds() <= 60:

                status = (
                    c.status or
                    "healthy"
                )

            else:

                status = "offline"

        else:

            status = "offline"


        # -------------------------------------------------
        # DISPLAY NAME
        # -------------------------------------------------

        if c.computer_id.startswith(
            "SIM-PC-"
        ):

            display_name = (

                c.hostname or
                c.computer_id

            )

        else:

            display_name = (

                f"LAB-REAL-{real_pc_number:03d}"

            )

            real_pc_number += 1


        # -------------------------------------------------
        # ADD COMPUTER
        # -------------------------------------------------

        result.append({

            "computer_id":
                c.computer_id,

            "hostname":
                display_name,

            "ip_address":
                c.ip_address or "",

            "os_name":
                c.os_name or "",

            "cpu_model":
                c.cpu_model or "",

            "ram_gb":
                c.ram_gb or 0,

            "last_seen":

                c.last_seen.isoformat()

                if c.last_seen

                else "",

            "last_health_score":

                c.last_health_score or 0,

            "status":
                status

        })


    return result


# =========================================================
# GET COMPUTER METRICS
# =========================================================

@app.get(
    "/api/computers/{computer_id}/metrics"
)
def get_metrics(

    computer_id: str,

    limit: int = 50,

    db: Session = Depends(get_db)

):

    # Do not allow a detail URL to cross the active monitoring mode.
    if not matches_monitoring_mode(computer_id, current_monitoring_mode):
        raise HTTPException(status_code=404, detail="Computer not found in the current monitoring mode.")

    rows = (

        db.query(Metric)

        .filter(

            Metric.computer_id ==
            computer_id

        )

        .order_by(

            desc(
                Metric.timestamp
            )

        )

        .limit(limit)

        .all()

    )


    return [

        {

            "timestamp":
                r.timestamp.isoformat(),

            "cpu_percent":
                r.cpu_percent,

            "ram_percent":
                r.ram_percent,

            "disk_percent":
                r.disk_percent,

            "network_sent_mb":
                r.network_sent_mb,

            "network_recv_mb":
                r.network_recv_mb,

            "uptime_hours":
                r.uptime_hours,

            "health_score":
                r.health_score,

            "anomaly_score":
                r.anomaly_score,

            "recommendation":
                r.recommendation

        }

        for r in reversed(
            rows
        )

    ]


# =========================================================
# LAB SUMMARY
# =========================================================

@app.get("/api/lab/summary")
def lab_summary(

    db: Session = Depends(get_db)

):

    computers = (

        db.query(Computer)

        .all()

    )


    computers = filter_by_monitoring_mode(
        computers,
        lambda computer: computer.computer_id,
        current_monitoring_mode
    )


    scores = [

        c.last_health_score

        for c in computers

        if c.last_health_score is not None

    ]


    healthy = sum(

        1

        for c in computers

        if c.status == "healthy"

    )


    warning = sum(

        1

        for c in computers

        if c.status == "warning"

    )


    return {

        "total_computers":
            len(computers),

        "healthy":
            healthy,

        "warning":
            warning,

        "average_health":

            round(

                sum(scores) /
                len(scores),

                2

            )

            if scores

            else 0

    }


# =========================================================
# AI ANALYSIS
# =========================================================

@app.get(
    "/api/computers/{computer_id}/analysis"
)
def get_ai_analysis(

    computer_id: str,

    db: Session = Depends(get_db)

):

    if not matches_monitoring_mode(computer_id, current_monitoring_mode):
        raise HTTPException(status_code=404, detail="Computer not found in the current monitoring mode.")

    rows = (

        db.query(Metric)

        .filter(

            Metric.computer_id ==
            computer_id

        )

        .order_by(

            desc(
                Metric.timestamp
            )

        )

        .limit(100)

        .all()

    )


    if not rows:

        raise HTTPException(

            status_code=404,

            detail=
                "No metrics found for this computer"

        )


    history = [

        {

            "cpu_percent":
                row.cpu_percent,

            "ram_percent":
                row.ram_percent,

            "disk_percent":
                row.disk_percent

        }

        for row in reversed(
            rows
        )

    ]


    latest = history[-1]


    analysis = analyze(

        latest["cpu_percent"],

        latest["ram_percent"],

        latest["disk_percent"],

        history

    )


    return {

        "computer_id":
            computer_id,

        "current":
            latest,

        "health_score":
            analysis["health_score"],

        "anomaly_score":
            analysis["anomaly_score"],

        "ai_confidence":
            analysis["ai_confidence"],

        "issue":
            analysis["issue"],

        "predicted_problem":
            analysis["predicted_problem"],

        "recommended_action":
            analysis["recommended_action"],

        "priority":
            analysis["priority"],

        "reason":
            analysis["reason"],

        "cpu_trend":
            analysis["cpu_trend"],

        "ram_trend":
            analysis["ram_trend"],

        "disk_trend":
            analysis["disk_trend"],

        "history": [

            {

                "timestamp":
                    row.timestamp.isoformat(),

                "cpu_percent":
                    row.cpu_percent,

                "ram_percent":
                    row.ram_percent,

                "disk_percent":
                    row.disk_percent,

                "health_score":
                    row.health_score,

                "anomaly_score":
                    row.anomaly_score,

                "network_sent_mb":
                    row.network_sent_mb,

                "network_recv_mb":
                    row.network_recv_mb,

                "uptime_hours":
                    row.uptime_hours

            }

            for row in reversed(
                rows
            )

        ]

    }


# =========================================================
# GET LIVE ALERTS
# =========================================================

@app.get("/api/alerts")
def get_alerts(

    db: Session = Depends(get_db)

):

    alerts = (

        db.query(Alert)

        .order_by(
            desc(Alert.created_at)
        )

        .limit(100)

        .all()

    )


    alerts = filter_by_monitoring_mode(
        alerts,
        lambda alert: alert.computer_id,
        current_monitoring_mode
    )


    return [

        {

            "id":
                alert.alert_id,

            "computer":
                alert.computer_id,

            "type":
                alert.type,

            "message":
                alert.message,

            "severity":
                alert.severity,

            "status":
                alert.status,

            "value":
                alert.value,

            "time":

                alert.created_at.isoformat()

                if alert.created_at

                else ""

        }

        for alert in alerts

    ]


# =========================================================
# RECEIVE SYSTEM EVENTS
# =========================================================

@app.post("/api/system-events")
def receive_system_event(
    payload: SystemEventCreate,
    db: Session = Depends(get_db)
):
    computer_id = payload.computer_id.strip()

    if not computer_id:
        raise HTTPException(
            status_code=400,
            detail="Computer ID is required."
        )

    # Avoid inserting the same event twice when the agent
    # retries a request after a timeout.
    if payload.event_key:
        existing = (
            db.query(SystemEvent)
            .filter(
                SystemEvent.event_key == payload.event_key
            )
            .first()
        )

        if existing:
            return {
                "message": "Event already received.",
                "duplicate": True,
                "event_id": existing.id,
                "incident_id": (
    db.query(ComputerIncident.incident_id)
    .filter(
        ComputerIncident.id == existing.incident_id
    )
    .scalar()
    if existing.incident_id is not None
    else None
)
            }

    event_code = (
        str(payload.event_code).strip()
        if payload.event_code is not None
        else ""
    )

    # Support codes such as "41" and
    # "Microsoft-Windows-Kernel-Power/41".
    code = event_code.rsplit("/", 1)[-1].strip()
    source = payload.source.strip().lower()

    classification = "unknown"
    confidence = "unknown"

    # Windows event 41: Kernel-Power.
    # Windows event 6008: previous shutdown was unexpected.
    unexpected_codes = {"41", "6008"}

    # Windows event 1074: a process/user initiated
    # shutdown or restart.
    # Event 6006: Event Log service stopped.
    # Event 6005: Event Log service started.
    normal_or_lifecycle_codes = {"1074", "6005", "6006"}

    is_windows_event = (
        "windows" in source
        or source == "win_event_log"
    )

    if is_windows_event and code in unexpected_codes:
        classification = "suspected"
        confidence = "high"

    elif is_windows_event and code in normal_or_lifecycle_codes:
        classification = "normal"
        confidence = "medium"

    elif payload.event_type.strip().lower() in {
        "unexpected_shutdown",
        "unexpected_restart"
    }:
        classification = "suspected"
        confidence = "medium"

    occurred_at = payload.occurred_at

    # Store timestamps consistently as naive UTC values,
    # matching the current database's datetime convention.
    if occurred_at and occurred_at.tzinfo:
        from datetime import timezone

        occurred_at = (
            occurred_at
            .astimezone(timezone.utc)
            .replace(tzinfo=None)
        )

    evidence_text = (
        json.dumps(payload.evidence)
        if payload.evidence is not None
        else None
    )

    system_event = SystemEvent(
        event_key=payload.event_key,
        computer_id=computer_id,
        event_type=payload.event_type.strip(),
        source=payload.source.strip(),
        event_code=event_code or None,
        message=payload.message,
        classification=classification,
        confidence=confidence,
        occurred_at=occurred_at,
        received_at=datetime.utcnow(),
        evidence=evidence_text
    )

    db.add(system_event)
    db.flush()

    incident = None
    incident_created = False

    if classification == "suspected":
        title = "Possible unexpected shutdown or restart"

        description = (
            f"Computer {computer_id} reported event code "
            f"{event_code or 'not provided'}. "
            "The evidence suggests an unexpected shutdown "
            "or restart, but does not establish the root cause."
        )

        incident, incident_created = create_incident(
            db=db,
            computer_id=computer_id,
            incident_type="unexpected_shutdown",
            title=title,
            description=description,
            severity="Critical",
            confidence=confidence,
            started_at=occurred_at
        )

        system_event.incident_id = incident.id

    db.commit()
    db.refresh(system_event)

    return {
        "message": "System event recorded.",
        "duplicate": False,
        "event_id": system_event.id,
        "classification": classification,
        "confidence": confidence,
        "incident_id": (
            incident.incident_id if incident else None
        ),
        "incident_created": incident_created
    }


# =========================================================
# GET SYSTEM EVENT HISTORY
# =========================================================

@app.get("/api/system-events")
def get_system_events(
    limit: int = 100,
    computer_id: str = None,
    db: Session = Depends(get_db)
):
    limit = max(1, min(limit, 500))

    query = db.query(SystemEvent)

    if computer_id:
        if not matches_monitoring_mode(computer_id, current_monitoring_mode):
            return []
        query = query.filter(
            SystemEvent.computer_id == computer_id
        )

    events = (
        query
        .order_by(desc(SystemEvent.received_at))
        .limit(limit)
        .all()
    )

    events = filter_by_monitoring_mode(
        events,
        lambda event: event.computer_id,
        current_monitoring_mode
    )

    return [
        {
            "id": event.id,
            "computer_id": event.computer_id,
            "event_type": event.event_type,
            "source": event.source,
            "event_code": event.event_code,
            "message": event.message,
            "classification": event.classification,
            "confidence": event.confidence,
            "occurred_at": (
                event.occurred_at.isoformat()
                if event.occurred_at else None
            ),
            "received_at": (
                event.received_at.isoformat()
                if event.received_at else None
            ),
            "incident_id": event.incident_id,
            "evidence": event.evidence
        }
        for event in events
    ]


# =========================================================
# GET INCIDENT HISTORY
# =========================================================

@app.get("/api/incidents")
def get_incidents(
    limit: int = 100,
    status: str = None,
    db: Session = Depends(get_db)
):
    limit = max(1, min(limit, 500))

    query = db.query(ComputerIncident)

    if status:
        query = query.filter(
            ComputerIncident.status == status
        )

    incidents = (
        query
        .order_by(desc(ComputerIncident.detected_at))
        .limit(limit)
        .all()
    )

    incidents = filter_by_monitoring_mode(
        incidents,
        lambda item: item.computer_id,
        current_monitoring_mode
    )

    return [
        {
            "id": item.id,
            "incident_id": item.incident_id,
            "computer_id": item.computer_id,
            "incident_type": item.incident_type,
            "title": item.title,
            "description": item.description,
            "severity": item.severity,
            "confidence": item.confidence,
            "status": item.status,
            "detected_at": (
                item.detected_at.isoformat()
                if item.detected_at else None
            ),
            "started_at": (
                item.started_at.isoformat()
                if item.started_at else None
            ),
            "resolved_at": (
                item.resolved_at.isoformat()
                if item.resolved_at else None
            ),
            "acknowledged_by": item.acknowledged_by,
            "acknowledged_at": (
                item.acknowledged_at.isoformat()
                if item.acknowledged_at else None
            ),
            "resolution_notes": item.resolution_notes,
            "last_updated": (
                item.last_updated.isoformat()
                if item.last_updated else None
            )
        }
        for item in incidents
    ]


# =========================================================
# UPDATE INCIDENT STATUS
# =========================================================

@app.patch("/api/incidents/{incident_id}")
def update_incident(
    incident_id: str,
    payload: IncidentUpdateRequest,
    db: Session = Depends(get_db)
):
    incident = (
        db.query(ComputerIncident)
        .filter(
            ComputerIncident.incident_id == incident_id
        )
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=404,
            detail="Incident not found."
        )

    if not matches_monitoring_mode(incident.computer_id, current_monitoring_mode):
        raise HTTPException(status_code=404, detail="Incident not found in the current monitoring mode.")

    now = datetime.utcnow()

    if payload.status is not None:
        incident.status = payload.status

        if payload.status == "Acknowledged":
            incident.acknowledged_at = now

        if payload.status == "Resolved":
            incident.resolved_at = now

        elif incident.resolved_at is not None:
            incident.resolved_at = None

    if payload.acknowledged_by is not None:
        incident.acknowledged_by = payload.acknowledged_by

    if payload.resolution_notes is not None:
        incident.resolution_notes = payload.resolution_notes

    incident.last_updated = now

    # Resolve the matching active alert when the incident
    # is resolved. Do not resolve unrelated resource alerts.
    if incident.status == "Resolved":
        related_alerts = (
            db.query(Alert)
            .filter(
                Alert.computer_id == incident.computer_id,
                Alert.type == incident.title,
                Alert.status == "Active"
            )
            .all()
        )

        for alert in related_alerts:
            alert.status = "Resolved"

    db.commit()
    db.refresh(incident)

    return {
        "message": "Incident updated.",
        "incident_id": incident.incident_id,
        "status": incident.status,
        "resolved_at": (
            incident.resolved_at.isoformat()
            if incident.resolved_at else None
        )
    }


# =========================================================
# TECHNICIAN - REPORT ISSUE
# =========================================================

@app.post("/api/issues")
def create_issue_report(

    issue: IssueReportCreate,

    db: Session = Depends(get_db)

):

    computer_id = (
        issue.computer_id.strip()
    )

    reported_by = (
        issue.reported_by.strip()
    )

    issue_type = (
        issue.issue_type.strip()
    )

    priority = (
        issue.priority.strip()
    )

    description = (
        issue.description.strip()
    )


    if not computer_id:

        raise HTTPException(
            status_code=400,
            detail="Computer is required."
        )


    if not reported_by:

        raise HTTPException(
            status_code=400,
            detail="Reporter information is required."
        )


    if not issue_type:

        raise HTTPException(
            status_code=400,
            detail="Issue type is required."
        )


    if not description:

        raise HTTPException(
            status_code=400,
            detail="Issue description is required."
        )


    valid_priorities = [

        "Low",
        "Medium",
        "High",
        "Critical"

    ]


    if priority not in valid_priorities:

        raise HTTPException(
            status_code=400,
            detail="Invalid priority."
        )


    computer = (

        db.query(Computer)

        .filter(
            Computer.computer_id ==
            computer_id
        )

        .first()

    )


    if computer is None:

        raise HTTPException(
            status_code=404,
            detail="Computer not found."
        )

    if not matches_monitoring_mode(computer_id, current_monitoring_mode):
        raise HTTPException(status_code=404, detail="Computer not found in the current monitoring mode.")


    report = IssueReport(

        computer_id =
            computer_id,

        reported_by =
            reported_by,

        issue_type =
            issue_type,

        priority =
            priority,

        description =
            description,

        status =
            "Open",

        created_at =
            datetime.utcnow()

    )


    db.add(
        report
    )

    db.commit()

    db.refresh(
        report
    )


    return {

        "id":
            report.id,

        "computer_id":
            report.computer_id,

        "reported_by":
            report.reported_by,

        "issue_type":
            report.issue_type,

        "priority":
            report.priority,

        "description":
            report.description,

        "status":
            report.status,

        "created_at":
            report.created_at.isoformat(),

        "message":
            "Issue reported successfully."

    }


# =========================================================
# TECHNICIAN - GET RECENT ISSUE REPORTS
# =========================================================

@app.get("/api/issues")
def get_issue_reports(

    db: Session = Depends(get_db)

):

    reports = (

        db.query(IssueReport)

        .order_by(
            desc(IssueReport.created_at)
        )

        .limit(50)

        .all()

    )

    reports = filter_by_monitoring_mode(
        reports,
        lambda report: report.computer_id,
        current_monitoring_mode
    )


    return [

        {

            "id":
                report.id,

            "computer_id":
                report.computer_id,

            "reported_by":
                report.reported_by,

            "issue_type":
                report.issue_type,

            "priority":
                report.priority,

            "description":
                report.description,

            "status":
                report.status,

            "created_at":

                report.created_at.isoformat()

                if report.created_at

                else ""

        }

        for report in reports

    ]

# =========================================================
# UPDATE ISSUE REPORT STATUS
# =========================================================

@app.patch("/api/issues/{issue_id}/status")
def update_issue_report_status(
    issue_id: int,
    payload: IssueReportStatusUpdate,
    db: Session = Depends(get_db)
):
    report = (
        db.query(IssueReport)
        .filter(IssueReport.id == issue_id)
        .first()
    )

    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Issue report not found."
        )

    if not matches_monitoring_mode(report.computer_id, current_monitoring_mode):
        raise HTTPException(status_code=404, detail="Issue report not found in the current monitoring mode.")

    report.status = payload.status

    db.commit()
    db.refresh(report)

    return {
        "message": "Issue report status updated successfully.",
        "id": report.id,
        "status": report.status
    }



# =========================================================
# PDF REPORT
# =========================================================

@app.get("/api/reports/{report_type}/pdf")
def generate_report_pdf(

    report_type: str,

    period: str = "Last 7 Days",

    mode: str = "real",

    db: Session = Depends(get_db)

):

    # Use the mode sent by Reports.jsx. Do not fall back silently
    # to global mode: a stale/missing frontend mode should be visible.
    report_mode = mode.strip().lower()
    if report_mode not in {"real", "simulator"}:
        raise HTTPException(
            status_code=400,
            detail="mode must be either 'real' or 'simulator'."
        )

    now = datetime.now(timezone.utc)
    
    IST = ZoneInfo("Asia/Kolkata")
    now_ist = now.astimezone(IST)

    period_map = {
        "Last 24 Hours": timedelta(hours=24),
        "Last 7 Days": timedelta(days=7),
        "Last 30 Days": timedelta(days=30),
        "Last 3 Months": timedelta(days=90)
    }
    duration = period_map.get(period, timedelta(days=7))
    start_time = now - duration

    # Query only data in the requested time window.
    metrics = (
        db.query(Metric)
        .filter(
            Metric.timestamp >= start_time,
            Metric.timestamp <= now
        )
        .order_by(Metric.timestamp.desc())
        .all()
    )
    alerts = (
        db.query(Alert)
        .filter(
            Alert.created_at >= start_time,
            Alert.created_at <= now
        )
        .order_by(Alert.created_at.desc())
        .all()
    )

    # Strictly partition records by the requested report mode.
    metrics = filter_by_monitoring_mode(
        metrics, lambda metric: metric.computer_id, report_mode
    )
    alerts = filter_by_monitoring_mode(
        alerts, lambda alert: alert.computer_id, report_mode
    )

    # IMPORTANT: include every computer in the requested mode, not only
    # computers which happened to have a metric inside this period.
    all_computers = db.query(Computer).all()
    computers = filter_by_monitoring_mode(
        all_computers, lambda computer: computer.computer_id, report_mode
    )
    computers.sort(key=lambda computer: computer.computer_id)

    computer_ids = {computer.computer_id for computer in computers}
    computer_ids.update(
        metric.computer_id for metric in metrics if metric.computer_id
    )
    # Metrics can exist even if a Computer row was removed. The set still
    # allows those records to be counted without leaking another mode.
    computer_ids = {
        computer_id for computer_id in computer_ids
        if matches_monitoring_mode(computer_id, report_mode)
    }

    prefix = "LAB-SIM-" if report_mode == "simulator" else "LAB-REAL-"
    sorted_ids = sorted(computer_ids)
    display_labels = {
        computer_id: f"{prefix}{index:03d}"
        for index, computer_id in enumerate(sorted_ids, start=1)
    }

    computer_by_id = {computer.computer_id: computer for computer in computers}
    # Build the table from the complete selected-mode ID set so stale metric
    # rows don't cause a real machine to appear in a simulator report.
    health_scores = [
        float(metric.health_score)
        for metric in metrics
        if metric.health_score is not None
    ]
    lab_health = round(sum(health_scores) / len(health_scores)) if health_scores else 0
    monitored_computers = len(computer_ids)
    alerts_detected = len(alerts)
    ai_predictions = sum(
        1 for metric in metrics
        if metric.anomaly_score is not None
        and float(metric.anomaly_score) < 0
    )

    reports_folder = Path("generated_reports")
    reports_folder.mkdir(parents=True, exist_ok=True)
    timestamp = now_ist.strftime("%Y%m%d_%H%M%S_%f")
    safe_report_type = (
        report_type.replace(" ", "_").replace("/", "_").replace("\\", "_")
    )
    filename = f"{safe_report_type}_{timestamp}.pdf"
    filepath = reports_folder / filename

    document = SimpleDocTemplate(
        str(filepath),
        pagesize=A4,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle", parent=styles["Title"],
        alignment=TA_CENTER, fontSize=20, spaceAfter=8
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle", parent=styles["Normal"],
        alignment=TA_CENTER, fontSize=10,
        textColor=colors.grey, spaceAfter=20
    )
    heading_style = ParagraphStyle(
        "ReportHeading", parent=styles["Heading2"],
        fontSize=14, spaceBefore=12, spaceAfter=8
    )
    body_style = ParagraphStyle(
        "ReportBody", parent=styles["Normal"],
        fontSize=10, leading=14
    )

    story = []
    
    # Create the PDF heading
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        "SmartLabTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=23,
        leading=28,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#123B65"),
        spaceAfter=8,
    )
    
    subtitle_style = ParagraphStyle(
        "SmartLabSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=15,
        leading=20,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#2878B5"),
        spaceAfter=14,
    )
    
    details_style = ParagraphStyle(
        "SmartLabDetails",
        parent=styles["Normal"],
        fontSize=9,
        leading=14,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#555555"),
    )

    # Use the selected report type dynamically
    report_title = str(report_type).replace("_", " ").strip().title()
    
    story.append(Paragraph("SMARTLAB AI", title_style))
    story.append(Paragraph(report_title, subtitle_style))
    
    from_text = start_time.astimezone(IST).strftime(
        "%d %b %Y, %I:%M %p IST"
    )
    
    to_text = now_ist.strftime("%d %b %Y, %I:%M %p IST")
    
    story.append(
        Paragraph(
            f"Reporting Period: {period}<br/>"
            f"{from_text} – {to_text}<br/>"
            f"Monitoring Mode: {report_mode.upper()}",
            details_style,
        )
    )
    
    story.append(Spacer(1, 10))
    story.append(
    HRFlowable(
        width="100%",
        thickness=1.5,
        color=colors.HexColor("#2878B5"),
        spaceAfter=18,
    )
)

    summary_data = [
        ["Metric", "Value"],
        ["Monitoring Mode", "SIMULATOR" if report_mode == "simulator" else "REAL"],
        ["Lab Health", f"{lab_health}%"],
        ["Computers Monitored", str(monitored_computers)],
        ["Alerts Detected", str(alerts_detected)],
        ["AI Anomalies Detected", str(ai_predictions)]
    ]
    summary_table = Table(summary_data, colWidths=[280, 180])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0d2133")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#27d9d0")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#183a52")),
        ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#f5f7fa")),
        ("TEXTCOLOR", (0, 1), (-1, -1), colors.HexColor("#071421")),
        ("PADDING", (0, 0), (-1, -1), 8)
    ]))
    story.extend([summary_table, Spacer(1, 20),
                  Paragraph("Computer Health During Selected Period", heading_style)])

    computer_data = [["Computer", "Hostname", "Avg Health", "Status"]]
    for computer_id in sorted(computer_ids):
        computer = computer_by_id.get(computer_id)
        computer_metrics = [
            metric for metric in metrics
            if metric.computer_id == computer_id and metric.health_score is not None
        ]
        scores = [float(metric.health_score) for metric in computer_metrics]
        average_health = round(sum(scores) / len(scores)) if scores else (
            round(float(computer.last_health_score))
            if computer and computer.last_health_score is not None else 0
        )
        status = "Healthy" if average_health >= 60 else "Warning"
        display = display_labels[computer_id]
        # Anonymized display labels are intentionally used for both columns.
        computer_data.append([display, display, f"{average_health}%", status])

    if len(computer_data) == 1:
        computer_data.append(["No computers", "-", "-", "-"])

    computer_table = Table(computer_data, colWidths=[120, 150, 80, 90], repeatRows=1)
    computer_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0d2133")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#27d9d0")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#183a52")),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("PADDING", (0, 0), (-1, -1), 6)
    ]))
    story.extend([computer_table, Spacer(1, 20),
                  Paragraph("Alerts During Selected Period", heading_style)])

    
    alert_cell_style = ParagraphStyle(
        "AlertCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7,
        leading=9,
        wordWrap="CJK",
    )

    alert_header_style = ParagraphStyle(
        "AlertHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7,
        leading=9,
        textColor=colors.HexColor("#27d9d0"),
        wordWrap="CJK",
    )

    alert_data = [[
        Paragraph("Computer", alert_header_style),
        Paragraph("Type", alert_header_style),
        Paragraph("Severity", alert_header_style),
        Paragraph("Status", alert_header_style),
        Paragraph("Value", alert_header_style),
    ]]

    for alert in alerts:
        alert_data.append([
            Paragraph(
                str(display_labels.get(alert.computer_id, "LAB-UNKNOWN")),
                alert_cell_style
            ),
            Paragraph(
                str(alert.type or "-"),
                alert_cell_style
            ),
            Paragraph(
                str(alert.severity or "-"),
                alert_cell_style
            ),
            Paragraph(
                str(alert.status or "-"),
                alert_cell_style
            ),
            Paragraph(
                str(alert.value or "-"),
                alert_cell_style
            ),
        ])

    if len(alert_data) == 1:
        alert_data.append([
            Paragraph("No alerts", alert_cell_style),
            Paragraph("-", alert_cell_style),
            Paragraph("-", alert_cell_style),
            Paragraph("-", alert_cell_style),
            Paragraph("-", alert_cell_style),
        ])

    alert_table = Table(
        alert_data,
        colWidths=[100, 165, 75, 75, 70],
        repeatRows=1,
    )

    alert_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0d2133")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#183a52")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))

    story.extend([
        alert_table,
        Spacer(1, 20),
        Paragraph("AI Monitoring Activity", heading_style),
        Paragraph(
            f"Total metric records analyzed: {len(metrics)}",
            body_style
        ),
        Paragraph(
            f"AI anomalies detected: {ai_predictions}",
            body_style
        ),
        Spacer(1, 15),
        Paragraph(
            "This report was generated automatically using "
            "SmartLab AI monitoring data filtered to the selected mode.",
            body_style
        ),
    ])

    def draw_report_footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.grey)
        
        canvas.drawRightString(
            A4[0] - 40,
            20,
            f"Generated on: {now_ist.strftime('%d %b %Y, %I:%M %p IST')}"
        )
        
        canvas.restoreState()

    document.build(
        story,
        onFirstPage=draw_report_footer,
        onLaterPages=draw_report_footer,
    )

    # Persist archive metadata so reports remain available after refresh/restart.
    archive_path = reports_folder / "report_archive.json"
    report_metadata = {
        "id": filename[:-4],
        "filename": filename,
        "name": report_type,
        "type": report_type,
        "period": period,
        "generated": now_ist.isoformat(),
        "status": "Generated",
        "mode": report_mode,
        "url": f"/api/reports/archive/{filename}",
        "data": {
            "labHealth": lab_health,
            "monitoredComputers": monitored_computers,
            "alertsDetected": alerts_detected,
            "aiPredictions": ai_predictions
        }
    }
    try:
        archive_items = []
        if archive_path.exists():
            with archive_path.open("r", encoding="utf-8") as archive_file:
                loaded = json.load(archive_file)
                if isinstance(loaded, list):
                    archive_items = loaded
        archive_items = [item for item in archive_items if item.get("filename") != filename]
        archive_items.insert(0, report_metadata)
        with archive_path.open("w", encoding="utf-8") as archive_file:
            json.dump(archive_items, archive_file, indent=2)
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Could not update report archive metadata: {exc}")

    print("\n========== PDF MODE DEBUG ==========")
    print("Requested mode:", repr(report_mode))
    
    print("Computer IDs in PDF:")
    for computer in computers:
        print("  COMPUTER:", repr(computer.computer_id))
        
    print("Computer IDs in metrics:")
    for computer_id in sorted({
        metric.computer_id for metric in metrics
        if metric.computer_id
    }):
        print("  METRIC:", repr(computer_id))
        
    print("Computer IDs in alerts:")
    for computer_id in sorted({
        alert.computer_id for alert in alerts
        if alert.computer_id
    }):
        print("  ALERT:", repr(computer_id))
        
    print("Metrics count:", len(metrics))
    print("Alerts count:", len(alerts))
    print("====================================\n")

    return FileResponse(
        path=str(filepath),
        media_type="application/pdf",
        filename=filename
    )


# =========================================================
# SAVED REPORT ARCHIVE
# =========================================================


@app.get("/api/reports/archive")
def list_saved_reports():
    reports_folder = Path("generated_reports").resolve()
    archive_path = reports_folder / "report_archive.json"

    if not archive_path.is_file():
        return []

    try:
        with archive_path.open("r", encoding="utf-8") as archive_file:
            items = json.load(archive_file)

        if not isinstance(items, list):
            return []

        # Keep only archive entries whose PDF files still exist.
        valid_reports = []

        for item in items:
            if not isinstance(item, dict):
                continue

            filename = item.get("filename", "")

            # Accept only simple PDF filenames.
            if (
                not isinstance(filename, str)
                or Path(filename).name != filename
                or not filename.lower().endswith(".pdf")
            ):
                continue

            pdf_path = (reports_folder / filename).resolve()

            # Ensure the PDF remains inside generated_reports.
            if pdf_path.parent != reports_folder:
                continue

            if pdf_path.is_file():
                valid_reports.append(item)

        # Save the cleaned archive so deleted PDFs disappear permanently.
        if valid_reports != items:
            with archive_path.open("w", encoding="utf-8") as archive_file:
                json.dump(valid_reports, archive_file, indent=2)

        return valid_reports

    except (OSError, json.JSONDecodeError) as exc:
        print(f"Could not load report archive: {exc}")
        return []


@app.get("/api/reports/archive/{filename}")
def get_saved_report_pdf(filename: str):
    # Prevent path traversal; only serve PDF files from generated_reports.
    if Path(filename).name != filename or not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Invalid report filename.")

    filepath = Path("generated_reports") / filename
    if not filepath.is_file():
        raise HTTPException(status_code=404, detail="Saved report not found.")

    return FileResponse(
        path=str(filepath),
        media_type="application/pdf",
        filename=filename,
    )


# =========================================================
# RESET SIMULATION
# =========================================================

@app.post("/api/simulation/reset")
def reset_simulation(

    db: Session = Depends(get_db)

):

    simulation_computers = (

        db.query(Computer)

        .filter(

            Computer.computer_id.like(
                "SIM-PC-%"
            )

        )

        .all()

    )


    simulation_ids = [

        computer.computer_id

        for computer in simulation_computers

    ]


    if not simulation_ids:

        return {

            "message":
                "No previous simulation data found.",

            "deleted":
                0

        }


    # -----------------------------------------------------
    # DELETE RELATED SIMULATION RECORDS
    # -----------------------------------------------------

    db.query(Metric).filter(
        Metric.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(Software).filter(
        Software.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(Alert).filter(
        Alert.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(SystemEvent).filter(
        SystemEvent.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(ComputerIncident).filter(
        ComputerIncident.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(IssueReport).filter(
        IssueReport.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.query(Computer).filter(
        Computer.computer_id.in_(simulation_ids)
    ).delete(synchronize_session=False)

    db.commit()

    return {
        "message": "Previous simulation data cleared.",
        "deleted": len(simulation_ids)
    }


# =========================================================
# MONITORING STATUS
# =========================================================

@app.get("/api/monitoring/status")
def monitoring_status():

    global simulator_process
    global current_monitoring_mode


    if current_monitoring_mode == "simulator":

        if simulator_process is None:

            return {

                "mode":
                    "simulator",

                "running":
                    False,

                "process_id":
                    None

            }


        return {

            "mode":
                "simulator",

            "running":
                simulator_process.poll() is None,

            "process_id":
                simulator_process.pid

        }


    return {

        "mode":
            "real",

        "running":
            True,

        "process_id":
            None

    }


# =========================================================
# START MONITORING
# =========================================================

@app.post("/api/monitoring/start")
def start_monitoring(

    request: MonitoringStartRequest

):

    global current_monitoring_mode
    global simulator_process


    # -----------------------------------------------------
    # VALIDATE MODE
    # -----------------------------------------------------

    if request.mode not in [

        "simulator",
        "real"

    ]:

        raise HTTPException(

            status_code=400,

            detail="Invalid monitoring mode."

        )


    # =====================================================
    # STOP PREVIOUS SIMULATOR
    # =====================================================

    if simulator_process is not None:

        try:

            if simulator_process.poll() is None:

                print(
                    "Stopping previous simulator..."
                )

                simulator_process.terminate()

                try:

                    simulator_process.wait(
                        timeout=3
                    )

                except subprocess.TimeoutExpired:

                    print(
                        "Simulator did not stop normally. "
                        "Killing process..."
                    )

                    simulator_process.kill()

                    simulator_process.wait(
                        timeout=3
                    )

        except Exception as e:

            print(
                "Could not stop previous simulator:",
                e
            )

        finally:

            simulator_process = None


    # =====================================================
    # SIMULATOR MODE
    # =====================================================

    if request.mode == "simulator":

        if request.number_of_pcs is None or request.number_of_pcs < 1:
            raise HTTPException(
                status_code=400,
                detail="Number of PCs must be greater than 0."
            )

        current_monitoring_mode = "simulator"

        print("Clearing previous simulation data...")

        cleanup_db = SessionLocal()
        try:
            simulation_computers = (
                cleanup_db.query(Computer)
                .filter(Computer.computer_id.like("SIM-PC-%"))
                .all()
            )
            simulation_ids = [computer.computer_id for computer in simulation_computers]

            if simulation_ids:
                cleanup_db.query(Metric).filter(
                    Metric.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.query(Software).filter(
                    Software.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.query(Alert).filter(
                    Alert.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.query(SystemEvent).filter(
                    SystemEvent.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.query(ComputerIncident).filter(
                    ComputerIncident.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.query(Computer).filter(
                    Computer.computer_id.in_(simulation_ids)
                ).delete(synchronize_session=False)
                cleanup_db.commit()
                print(f"Cleared {len(simulation_ids)} previous simulated PC(s).")
            else:
                print("No previous simulation PCs found.")

        except Exception as e:
            cleanup_db.rollback()
            current_monitoring_mode = "real"
            raise HTTPException(
                status_code=500,
                detail=f"Unable to clear previous simulation data: {str(e)}"
            )
        finally:
            cleanup_db.close()

        base_dir = Path(__file__).resolve().parent.parent.parent
        simulator_path = base_dir / "simulation" / "simulator.py"

        print("========================================")
        print("Starting SmartLab AI Simulator")
        print("Simulator path:", simulator_path)
        print("Simulator exists:", simulator_path.exists())
        print("Requested virtual PCs:", request.number_of_pcs)
        print("========================================")

        if not simulator_path.exists():
            current_monitoring_mode = "real"
            raise HTTPException(
                status_code=500,
                detail=f"Simulator file not found at: {simulator_path}"
            )

        try:
            simulator_process = subprocess.Popen(
                [
                    sys.executable,
                    "-u",
                    str(simulator_path),
                    str(request.number_of_pcs)
                ],
                cwd=str(simulator_path.parent),
                stdout=None,
                stderr=None
            )

            time.sleep(1)

            if simulator_process.poll() is not None:
                exit_code = simulator_process.returncode
                simulator_process = None
                current_monitoring_mode = "real"
                raise HTTPException(
                    status_code=500,
                    detail=(
                        "Simulator started but exited immediately. "
                        f"Exit code: {exit_code}. Check the simulator console/log."
                    )
                )

            print("Simulator started with", request.number_of_pcs, "PC(s).")
            print("Simulator PID:", simulator_process.pid)

            return {
                "message": "Simulator started successfully.",
                "mode": "simulator",
                "number_of_pcs": request.number_of_pcs,
                "process_id": simulator_process.pid
            }

        except HTTPException:
            raise
        except Exception as e:
            simulator_process = None
            current_monitoring_mode = "real"
            raise HTTPException(
                status_code=500,
                detail=f"Unable to start simulator: {str(e)}"
            )

    # =====================================================
    # REAL MONITORING
    # =====================================================

    current_monitoring_mode = "real"

    print("Real monitoring selected.")

    return {
        "message": "Real monitoring selected.",
        "mode": "real"
    }
