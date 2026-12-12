from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey
from datetime import datetime

from .database import Base


# =========================================================
# COMPUTER
# =========================================================

class Computer(Base):
    __tablename__ = "computers"

    id = Column(Integer, primary_key=True)

    computer_id = Column(
        String(100),
        unique=True,
        index=True,
        nullable=False
    )

    hostname = Column(String(255))
    ip_address = Column(String(100))
    os_name = Column(String(255))
    cpu_model = Column(String(255))
    ram_gb = Column(Float)

    last_seen = Column(DateTime)

    last_health_score = Column(
        Float,
        default=0
    )

    status = Column(
        String(50),
        default="offline"
    )


# =========================================================
# METRICS
# =========================================================

class Metric(Base):
    __tablename__ = "metrics"

    id = Column(
        Integer,
        primary_key=True
    )

    computer_id = Column(
        String(100),
        index=True,
        nullable=False
    )

    timestamp = Column(
        DateTime,
        default=datetime.utcnow,
        index=True
    )

    cpu_percent = Column(Float)
    ram_percent = Column(Float)
    disk_percent = Column(Float)

    network_sent_mb = Column(Float)
    network_recv_mb = Column(Float)

    uptime_hours = Column(Float)

    health_score = Column(Float)
    anomaly_score = Column(Float)

    recommendation = Column(Text)


# =========================================================
# SOFTWARE
# =========================================================

class Software(Base):
    __tablename__ = "software"

    id = Column(
        Integer,
        primary_key=True
    )

    computer_id = Column(
        String(100),
        index=True,
        nullable=False
    )

    name = Column(String(500))
    version = Column(String(255))

    collected_at = Column(
        DateTime,
        default=datetime.utcnow
    )


# =========================================================
# USER
# =========================================================

class User(Base):
    __tablename__ = "users"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    username = Column(
        String(100),
        unique=True,
        index=True,
        nullable=False
    )

    password_hash = Column(
        String(255),
        nullable=False
    )

    full_name = Column(
        String(255),
        nullable=False
    )

    role = Column(
        String(50),
        nullable=False,
        default="teacher"
    )

    is_active = Column(
        Integer,
        default=1
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )

# =========================================================
# TECHNICIAN ISSUE REPORT
# =========================================================

class IssueReport(Base):
    __tablename__ = "issue_reports"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    computer_id = Column(
        String(100),
        nullable=False,
        index=True
    )

    reported_by = Column(
        String(100),
        nullable=False
    )

    issue_type = Column(
        String(100),
        nullable=False
    )

    priority = Column(
        String(50),
        nullable=False,
        default="Medium"
    )

    description = Column(
        Text,
        nullable=False
    )

    status = Column(
        String(50),
        nullable=False,
        default="Open"
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        index=True
    )

# =========================================================
# SYSTEM ALERT
# =========================================================

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    alert_id = Column(
        String(100),
        unique=True,
        index=True,
        nullable=False
    )

    computer_id = Column(
        String(100),
        nullable=False,
        index=True
    )

    type = Column(
        String(255),
        nullable=False
    )

    message = Column(
        Text,
        nullable=False
    )

    severity = Column(
        String(50),
        nullable=False
    )

    status = Column(
        String(50),
        nullable=False,
        default="Active"
    )

    value = Column(
        String(100)
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        index=True
    )


# =========================================================
# COMPUTER INCIDENT
# =========================================================

class ComputerIncident(Base):
    __tablename__ = "computer_incidents"

    id = Column(Integer, primary_key=True, index=True)

    incident_id = Column(
        String(100),
        unique=True,
        index=True,
        nullable=False
    )

    computer_id = Column(
        String(100),
        index=True,
        nullable=False
    )

    incident_type = Column(
        String(100),
        nullable=False
    )

    title = Column(String(255), nullable=False)
    description = Column(Text)

    severity = Column(
        String(50),
        default="Medium",
        nullable=False
    )

    # Confirmed, suspected, or unknown
    confidence = Column(String(50), default="unknown")

    # Open, Acknowledged, Investigating, Resolved
    status = Column(
        String(50),
        default="Open",
        nullable=False
    )

    detected_at = Column(
        DateTime,
        default=datetime.utcnow,
        index=True
    )

    started_at = Column(DateTime)
    resolved_at = Column(DateTime)

    acknowledged_by = Column(String(100))
    acknowledged_at = Column(DateTime)

    resolution_notes = Column(Text)

    last_updated = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )


# =========================================================
# COMPUTER SYSTEM EVENT
# =========================================================

class SystemEvent(Base):
    __tablename__ = "system_events"

    id = Column(Integer, primary_key=True, index=True)

    # Unique identifier for deduplication when supplied
    event_key = Column(
        String(255),
        unique=True,
        index=True,
        nullable=True
    )

    computer_id = Column(
        String(100),
        index=True,
        nullable=False
    )

    # Examples: shutdown, restart, boot, heartbeat_lost
    event_type = Column(
        String(100),
        nullable=False
    )

    # Examples: windows_event_log, monitoring_agent, server
    source = Column(
        String(100),
        nullable=False
    )

    event_code = Column(String(100))

    message = Column(Text)

    # Normal, suspected, confirmed, unknown
    classification = Column(
        String(50),
        default="unknown"
    )

    confidence = Column(String(50), default="unknown")

    # Time the event occurred on the computer
    occurred_at = Column(DateTime, index=True)

    # Time the server received the event
    received_at = Column(
        DateTime,
        default=datetime.utcnow,
        index=True
    )

    # Optional link to the related incident
    incident_id = Column(
        Integer,
        ForeignKey("computer_incidents.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    # Extra evidence stored as a JSON string
    evidence = Column(Text)