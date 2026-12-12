from pydantic import BaseModel, Field
from typing import List, Optional

from datetime import datetime
from typing import Any, Dict


# =========================================================
# SOFTWARE
# =========================================================

class SoftwareItem(BaseModel):
    name: str
    version: str = "Unknown"


# =========================================================
# METRICS
# =========================================================

class MetricsPayload(BaseModel):
    computer_id: str
    hostname: str
    ip_address: str
    os_name: str
    cpu_model: str
    ram_gb: float

    cpu_percent: float
    ram_percent: float
    disk_percent: float

    network_sent_mb: float
    network_recv_mb: float

    uptime_hours: float

    software: Optional[List[SoftwareItem]] = Field(
    default_factory=list
)


# =========================================================
# COMPUTER OUTPUT
# =========================================================

class ComputerOut(BaseModel):
    computer_id: str
    hostname: str
    ip_address: str
    os_name: str
    cpu_model: str
    ram_gb: float
    last_seen: str
    last_health_score: float
    status: str


# =========================================================
# METRIC OUTPUT
# =========================================================

class MetricOut(BaseModel):
    timestamp: str

    cpu_percent: float
    ram_percent: float
    disk_percent: float

    health_score: float
    anomaly_score: float

    recommendation: str


# =========================================================
# LOGIN
# =========================================================

class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    id: int
    username: str
    full_name: str
    role: str


# =========================================================
# SIGN UP
# =========================================================

class SignupRequest(BaseModel):
    full_name: str
    username: str
    password: str
    confirm_password: str


class SignupResponse(BaseModel):
    id: int
    username: str
    full_name: str
    role: str


# =========================================================
# ADMIN USER CREATION
# =========================================================

class CreateUserRequest(BaseModel):
    username: str
    password: str
    full_name: str
    role: str = "teacher"


# =========================================================
# USER OUTPUT
# =========================================================

class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    is_active: int

# =========================================================
# TECHNICIAN ISSUE REPORT
# =========================================================

class IssueReportCreate(BaseModel):
    computer_id: str
    reported_by: str
    issue_type: str
    priority: str
    description: str


# =========================================================
# ISSUE REPORT STATUS UPDATE
# =========================================================

class IssueReportStatusUpdate(BaseModel):
    status: str = Field(
        ...,
        pattern="^(Open|In Progress|Resolved)$"
    )


class IssueReportOut(BaseModel):
    id: int
    computer_id: str
    reported_by: str
    issue_type: str
    priority: str
    description: str
    status: str
    created_at: str

class MonitoringStartRequest(BaseModel):
    mode: str
    number_of_pcs: Optional[int] = None


# =========================================================
# SYSTEM EVENT INGESTION
# =========================================================

class SystemEventCreate(BaseModel):
    computer_id: str = Field(..., min_length=1, max_length=100)

    event_type: str = Field(..., min_length=1, max_length=100)

    source: str = Field(..., min_length=1, max_length=100)

    event_code: Optional[str] = None

    message: Optional[str] = None

    occurred_at: Optional[datetime] = None

    event_key: Optional[str] = Field(
        default=None,
        max_length=255
    )

    evidence: Optional[Dict[str, Any]] = None


# =========================================================
# SYSTEM EVENT OUTPUT
# =========================================================

class SystemEventOut(BaseModel):
    id: int
    computer_id: str
    event_type: str
    source: str
    event_code: Optional[str] = None
    message: Optional[str] = None
    classification: str
    confidence: str
    occurred_at: Optional[datetime] = None
    received_at: datetime
    incident_id: Optional[int] = None
    evidence: Optional[str] = None


# =========================================================
# COMPUTER INCIDENT OUTPUT
# =========================================================

class ComputerIncidentOut(BaseModel):
    id: int
    incident_id: str
    computer_id: str
    incident_type: str
    title: str
    description: Optional[str] = None
    severity: str
    confidence: str
    status: str
    detected_at: datetime
    started_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None
    last_updated: Optional[datetime] = None


# =========================================================
# INCIDENT STATUS UPDATE
# =========================================================

class IncidentUpdateRequest(BaseModel):
    status: Optional[str] = Field(
        default=None,
        pattern="^(Open|Acknowledged|Investigating|Resolved)$"
    )

    acknowledged_by: Optional[str] = Field(
        default=None,
        max_length=100
    )

    resolution_notes: Optional[str] = None