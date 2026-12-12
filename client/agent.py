import json
import platform
import socket
import time
import uuid
from pathlib import Path
import subprocess

import psutil
import requests


# =========================================================
# CONFIGURATION
# =========================================================

BASE_DIR = Path(__file__).resolve().parent

CONFIG_FILE = BASE_DIR / "config.json"
ID_FILE = BASE_DIR / "computer_id.txt"


if not CONFIG_FILE.exists():
    raise FileNotFoundError(
        f"config.json not found at: {CONFIG_FILE}"
    )


with open(CONFIG_FILE, "r", encoding="utf-8") as file:
    CONFIG = json.load(file)


SERVER_URL = CONFIG["server_url"].rstrip("/")
INTERVAL = CONFIG.get("interval_seconds", 5)
REQUEST_TIMEOUT = CONFIG.get("request_timeout_seconds", 5)

# How often to check Windows Event Logs
EVENT_CHECK_INTERVAL = CONFIG.get(
    "event_check_interval_seconds",
    60
)


# =========================================================
# COMPUTER ID
# =========================================================

def get_computer_id():
    """
    Gets the permanent ID for this computer.

    The ID is stored locally so the same computer
    keeps the same ID every time the agent starts.
    """

    if ID_FILE.exists():
        existing_id = ID_FILE.read_text(
            encoding="utf-8"
        ).strip()

        if existing_id:
            return existing_id

    new_id = str(uuid.uuid4())

    ID_FILE.write_text(
        new_id,
        encoding="utf-8"
    )

    return new_id


computer_id = get_computer_id()

# Stores the latest processed Windows event record ID.
# Each computer gets its own checkpoint file.
EVENT_CHECKPOINT_FILE = (
    BASE_DIR / f"last_event_record_id_{computer_id}.txt"
)


# =========================================================
# NETWORK INFORMATION
# =========================================================

def get_ip():
    """
    Gets the local IP address of this computer.
    """

    try:
        sock = socket.socket(
            socket.AF_INET,
            socket.SOCK_DGRAM
        )

        sock.settimeout(2)

        sock.connect(
            ("8.8.8.8", 80)
        )

        ip = sock.getsockname()[0]

        sock.close()

        return ip

    except Exception:
        return "127.0.0.1"


# =========================================================
# SYSTEM UPTIME
# =========================================================

def get_uptime_hours():
    """
    Returns system uptime in hours.
    """

    try:
        uptime_seconds = (
            time.time() - psutil.boot_time()
        )

        return round(
            uptime_seconds / 3600,
            2
        )

    except Exception:
        return 0


# =========================================================
# INSTALLED SOFTWARE
# =========================================================

def get_software():
    """
    Gets installed Windows software.

    The backend expects each software item in this format:

    {
        "name": "Google Chrome",
        "version": "140.0..."
    }
    """

    software = []

    if platform.system().lower() != "windows":
        return software

    try:
        import winreg

        registry_paths = [
            (
                winreg.HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"
            ),
            (
                winreg.HKEY_LOCAL_MACHINE,
                r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"
            )
        ]

        for root, path in registry_paths:

            try:
                key = winreg.OpenKey(
                    root,
                    path
                )

            except Exception:
                continue

            try:
                number_of_subkeys = (
                    winreg.QueryInfoKey(key)[0]
                )

                for index in range(
                    number_of_subkeys
                ):

                    try:
                        subkey_name = (
                            winreg.EnumKey(
                                key,
                                index
                            )
                        )

                        subkey = winreg.OpenKey(
                            key,
                            subkey_name
                        )

                        try:
                            # -------------------------
                            # Software Name
                            # -------------------------

                            try:
                                name = winreg.QueryValueEx(
                                    subkey,
                                    "DisplayName"
                                )[0]

                            except Exception:
                                name = None

                            if not name:
                                continue

                            # -------------------------
                            # Software Version
                            # -------------------------

                            try:
                                version = winreg.QueryValueEx(
                                    subkey,
                                    "DisplayVersion"
                                )[0]

                            except Exception:
                                version = "Unknown"

                            software.append({
                                "name": str(name),
                                "version": str(version)
                            })

                        except Exception:
                            pass

                        finally:
                            winreg.CloseKey(
                                subkey
                            )

                    except Exception:
                        continue

            finally:
                winreg.CloseKey(
                    key
                )

    except Exception:
        return software


    # =====================================================
    # REMOVE DUPLICATE SOFTWARE
    # =====================================================

    unique_software = {}

    for item in software:

        name_key = item["name"].lower()

        if name_key not in unique_software:
            unique_software[name_key] = item


    software = sorted(
        unique_software.values(),
        key=lambda item: item["name"].lower()
    )

    return software


# =========================================================
# COLLECT SYSTEM METRICS
# =========================================================

def collect():

    # CPU
    cpu_percent = psutil.cpu_percent(
        interval=1
    )

    # RAM
    ram = psutil.virtual_memory()

    # Disk
    disk_percent = 0

    try:
        disk_percent = psutil.disk_usage(
            "C:\\"
        ).percent

    except Exception:
        pass

    # Network
    network = psutil.net_io_counters()

    # CPU model
    cpu_model = platform.processor()

    if not cpu_model:
        cpu_model = "Unknown CPU"

    # RAM in GB
    ram_gb = round(
        ram.total / (1024 ** 3),
        2
    )

    # Software
    software = get_software()

    return {

        # ---------------------------------------------
        # Computer identification
        # ---------------------------------------------

        "computer_id": computer_id,

        "hostname": socket.gethostname(),

        "ip_address": get_ip(),


        # ---------------------------------------------
        # Operating system
        # ---------------------------------------------

        "os_name": platform.platform(),


        # ---------------------------------------------
        # Hardware
        # ---------------------------------------------

        "cpu_model": cpu_model,

        "ram_gb": ram_gb,


        # ---------------------------------------------
        # Current usage
        # ---------------------------------------------

        "cpu_percent": round(
            cpu_percent,
            2
        ),

        "ram_percent": round(
            ram.percent,
            2
        ),

        "disk_percent": round(
            disk_percent,
            2
        ),


        # ---------------------------------------------
        # Network
        # ---------------------------------------------

        "network_sent_mb": round(
            network.bytes_sent / (1024 ** 2),
            2
        ),

        "network_recv_mb": round(
            network.bytes_recv / (1024 ** 2),
            2
        ),


        # ---------------------------------------------
        # Uptime
        # ---------------------------------------------

        "uptime_hours": get_uptime_hours(),


        # ---------------------------------------------
        # Installed software
        # ---------------------------------------------

        "software": software
    }


# =========================================================
# SEND METRICS TO SERVER
# =========================================================

def send_metrics(data):

    url = f"{SERVER_URL}/api/metrics"

    try:

        response = requests.post(
            url,
            json=data,
            timeout=REQUEST_TIMEOUT
        )

        response.raise_for_status()

        return True

    except requests.exceptions.ConnectionError:

        print(
            "CONNECTION ERROR: Unable to connect to server."
        )

        return False

    except requests.exceptions.Timeout:

        print(
            "TIMEOUT ERROR: Server did not respond."
        )

        return False

    except requests.exceptions.HTTPError as error:

        print(
            f"SERVER ERROR: {error}"
        )

        try:
            print(
                "Response:",
                response.text
            )

        except Exception:
            pass

        return False

    except requests.exceptions.RequestException as error:

        print(
            f"REQUEST ERROR: {error}"
        )

        return False

    except Exception as error:

        print(
            f"UNEXPECTED ERROR: {error}"
        )

        return False



# =========================================================
# WINDOWS EVENT LOG COLLECTION
# =========================================================

WINDOWS_EVENT_IDS = [41, 6008, 1074, 6005, 6006]


def get_last_event_record_id():
    """Read the last successfully processed event record ID."""

    if not EVENT_CHECKPOINT_FILE.exists():
        return None

    try:
        value = EVENT_CHECKPOINT_FILE.read_text(
            encoding="utf-8"
        ).strip()

        return int(value) if value else None

    except (ValueError, OSError):
        return None


def save_last_event_record_id(record_id):
    """Save the event checkpoint after successful delivery."""

    EVENT_CHECKPOINT_FILE.write_text(
        str(record_id),
        encoding="utf-8"
    )


def read_windows_system_events():
    """
    Read selected Windows System events from the last 24 hours.
    Returns a list of event dictionaries.
    """

    if platform.system().lower() != "windows":
        return []

    powershell_script = r"""
$events = @(
    Get-WinEvent -FilterHashtable @{
        LogName = 'System'
        Id = @(41, 6008, 1074, 6005, 6006)
        StartTime = (Get-Date).AddDays(-1)
    } -ErrorAction SilentlyContinue |
    Sort-Object RecordId |
    ForEach-Object {
        [PSCustomObject]@{
            Id = [int]$_.Id
            RecordId = [long]$_.RecordId
            TimeCreatedUtc = $_.TimeCreated.ToUniversalTime().ToString('o')
            ProviderName = [string]$_.ProviderName
            Message = [string]$_.Message
        }
    }
)

ConvertTo-Json -InputObject $events -Depth 4 -Compress
"""

    try:
        result = subprocess.run(
            [
                "powershell.exe",
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                powershell_script
            ],
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
            creationflags=getattr(
                subprocess,
                "CREATE_NO_WINDOW",
                0
            )
        )

        if result.returncode != 0:
            print(
                "EVENT LOG ERROR:",
                result.stderr.strip() or
                "PowerShell could not read the event log."
            )
            return None

        output = result.stdout.strip()

        if not output:
            return []

        events = json.loads(output)

        if isinstance(events, dict):
            events = [events]

        return events if isinstance(events, list) else None

    except subprocess.TimeoutExpired:
        print("EVENT LOG ERROR: PowerShell timed out.")
        return None

    except json.JSONDecodeError:
        print("EVENT LOG ERROR: Could not parse PowerShell output.")
        return None

    except Exception as error:
        print(f"EVENT LOG ERROR: {error}")
        return None


def send_system_event(event):
    """Send one Windows event to the SmartLab AI backend."""

    record_id = event.get("RecordId")
    event_id = event.get("Id")

    payload = {
        "computer_id": computer_id,
        "event_key": f"{computer_id}-System-{record_id}",
        "source": "windows_event_log",
        "event_type": "windows_event_log",
        "event_code": str(event_id),
        "message": (
            event.get("Message")
            or "Windows System event recorded."
        ),
        "occurred_at": event.get("TimeCreatedUtc"),
        "evidence": {
            "record_id": record_id,
            "provider": event.get("ProviderName"),
            "log_name": "System"
        }
    }

    try:
        response = requests.post(
            f"{SERVER_URL}/api/system-events",
            json=payload,
            timeout=REQUEST_TIMEOUT
        )

        response.raise_for_status()

        print(
            f"System event sent: ID={event_id}, "
            f"Record={record_id}"
        )

        return True

    except requests.exceptions.RequestException as error:
        print(
            f"EVENT SEND ERROR: Event {event_id}, "
            f"record {record_id}: {error}"
        )

        return False


def collect_and_send_system_events():
    """
    Collect new Windows events and deliver them to the API.

    The checkpoint advances only when all pending events have
    been accepted by the backend. Retried events use the same
    event_key, allowing the backend to identify duplicates.
    """

    if platform.system().lower() != "windows":
        return

    events = read_windows_system_events()

    # None means collection failed; try again next time.
    if events is None:
        return

    if not events:
        print("No matching Windows System events found.")
        return

    try:
        last_record_id = get_last_event_record_id()

        # On first run, process matching events found in the
        # last 24 hours. On later runs, process newer records.
        if last_record_id is None:
            pending_events = events
        else:
            pending_events = [
                event for event in events
                if int(event.get("RecordId", 0)) > last_record_id
            ]

        if not pending_events:
            return

        print(
            f"New Windows events detected: "
            f"{len(pending_events)}"
        )

        # If one send fails, stop and retry on the next check.
        # Previously sent events are safe to retry because
        # their event_key remains unchanged.
        for event in pending_events:
            if not send_system_event(event):
                print(
                    "Event checkpoint unchanged; "
                    "will retry on the next check."
                )
                return

        # Save the checkpoint only after successful delivery
        # of every pending event.
        newest_record_id = max(
            int(event["RecordId"])
            for event in events
        )

        save_last_event_record_id(newest_record_id)

        print(
            f"Windows event check complete. "
            f"Checkpoint: {newest_record_id}"
        )

    except Exception as error:
        print(f"EVENT COLLECTION ERROR: {error}")


# =========================================================
# DISPLAY STARTUP INFORMATION
# =========================================================

def print_startup_info():

    print("=" * 55)

    print(
        "SmartLab Monitoring Agent Started"
    )

    print(
        f"Server: {SERVER_URL}"
    )

    print(
        f"Computer ID: {computer_id}"
    )

    print(
        f"Hostname: {socket.gethostname()}"
    )

    print(
        f"Local IP: {get_ip()}"
    )

    print(
        f"Interval: {INTERVAL} seconds"
    )

    print("=" * 55)


# =========================================================
# MAIN LOOP
# =========================================================

def main():

    print_startup_info()

    # Check Windows Event Logs immediately, then periodically.
    last_event_check = 0

    while True:

        try:

            data = collect()

            print(
                f"Collected metrics: "
                f"CPU={data['cpu_percent']}% "
                f"RAM={data['ram_percent']}% "
                f"Disk={data['disk_percent']}%"
            )

            print(
                f"Software detected: "
                f"{len(data['software'])}"
            )

            print(
                f"Sending metrics to: "
                f"{SERVER_URL}/api/metrics"
            )

            success = send_metrics(
                data
            )

            if success:

                print(
                    "Metrics sent successfully."
                )

            else:

                print(
                    "Failed to send metrics."
                )

            # ---------------------------------------------------------
            # WINDOWS EVENT LOG MONITORING
            # ---------------------------------------------------------
            
            if (
                time.time() - last_event_check
                >= EVENT_CHECK_INTERVAL
            ):
                
                print("Checking Windows System events...")
                collect_and_send_system_events()
                last_event_check = time.time()

            print("-" * 55)

        except KeyboardInterrupt:

            print(
                "\nSmartLab Monitoring Agent stopped."
            )

            break

        except Exception as error:

            print(
                f"Agent error: {error}"
            )

        time.sleep(
            INTERVAL
        )


# =========================================================
# START AGENT
# =========================================================

if __name__ == "__main__":
    main()