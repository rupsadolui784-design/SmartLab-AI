import random
import time
import requests
import sys

if sys.stdout:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

if sys.stderr:
    try:
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass


SERVER_URL = "http://127.0.0.1:8000"


def generate_simulated_ip(index):
    """
    Generates a unique valid simulated IP address.
    """

    third_octet = ((index - 1) // 254) + 1
    fourth_octet = ((index - 1) % 254) + 1

    return f"10.0.{third_octet}.{fourth_octet}"


def make_pc(index):
    """
    Creates one simulated computer.

    Virtual computer naming:
        SIM-PC-001
        SIM-PC-002
        SIM-PC-003
        ...
    """

    computer_name = f"SIM-PC-{index:03d}"

    return {
        "computer_id": computer_name,
        "hostname": computer_name,

        "ip_address": generate_simulated_ip(index),

        "os_name": "Windows 11 (Simulation)",

        "cpu_model": "Simulated Intel Core i5",

        "ram_gb": 8.0,

        "cpu_percent": random.uniform(
            10,
            60
        ),

        "ram_percent": random.uniform(
            20,
            65
        ),

        "disk_percent": random.uniform(
            30,
            80
        ),

        "network_sent_mb": random.uniform(
            100,
            1000
        ),

        "network_recv_mb": random.uniform(
            100,
            1500
        ),

        "uptime_hours": random.uniform(
            1,
            300
        ),

        "software": [
            {
                "name": "Python",
                "version": "3.11"
            },
            {
                "name": "Visual Studio Code",
                "version": "1.x"
            }
        ],
    }


def send_metrics(pc):
    """
    Sends the current simulated PC metrics to the backend.
    """

    try:

        response = requests.post(
            f"{SERVER_URL}/api/metrics",
            json=pc,
            timeout=5
        )

        if response.ok:

            print(
                f"{pc['computer_id']} → "
                f"CPU: {pc['cpu_percent']:.1f}% | "
                f"RAM: {pc['ram_percent']:.1f}% | "
                f"Disk: {pc['disk_percent']:.1f}% | "
                f"Status: {response.status_code}"
            )

            return True

        print(
            f"{pc['computer_id']} → "
            f"Server returned {response.status_code}"
        )

        return False

    except requests.exceptions.RequestException as e:

        print(
            f"{pc['computer_id']} → "
            f"Connection error: {e}"
        )

        return False


def update_pc(pc):
    """
    Updates simulated hardware values.
    """

    # -----------------------------
    # CPU variation
    # -----------------------------

    pc["cpu_percent"] = max(
        1,
        min(
            100,
            pc["cpu_percent"]
            + random.uniform(-10, 10)
        )
    )

    # -----------------------------
    # RAM variation
    # -----------------------------

    pc["ram_percent"] = max(
        5,
        min(
            100,
            pc["ram_percent"]
            + random.uniform(-5, 5)
        )
    )

    # -----------------------------
    # Disk variation
    # -----------------------------

    pc["disk_percent"] = max(
        10,
        min(
            100,
            pc["disk_percent"]
            + random.uniform(-1, 1)
        )
    )

    # -----------------------------
    # Random anomaly
    # -----------------------------

    if random.random() < 0.04:

        pc["cpu_percent"] = random.uniform(
            88,
            99
        )

        pc["ram_percent"] = random.uniform(
            85,
            98
        )

    # -----------------------------
    # Network activity
    # -----------------------------

    pc["network_sent_mb"] += random.uniform(
        0.5,
        10
    )

    pc["network_recv_mb"] += random.uniform(
        0.5,
        15
    )

    # -----------------------------
    # Uptime
    # -----------------------------

    pc["uptime_hours"] += (
        5 / 3600
    )


def run_simulator(num_pcs):

    print()
    print("=" * 55)
    print("                 SMARTLAB AI")
    print("                   SIMULATOR")
    print("=" * 55)
    print()

    print(
        "Preparing simulation..."
    )

    print()

    # --------------------------------
    # Create EXACT number requested
    # --------------------------------

    pcs = [
        make_pc(index)
        for index in range(
            1,
            num_pcs + 1
        )
    ]

    print("=" * 55)
    print("              SIMULATOR STARTED")
    print("=" * 55)

    print()

    print(
        f"Virtual PCs: {len(pcs)}"
    )

    print()

    for pc in pcs:

        print(
            f"✓ {pc['computer_id']} "
            f"({pc['ip_address']})"
        )

    print()

    print(
        "Sending simulated data to SmartLab AI..."
    )

    print(
        "Press CTRL+C to stop."
    )

    print()

    # --------------------------------
    # Continuous simulation
    # --------------------------------

    try:

        while True:

            for pc in pcs:

                update_pc(pc)

                send_metrics(pc)

            print()

            time.sleep(5)

    except KeyboardInterrupt:

        print()
        print("=" * 55)
        print("             SIMULATOR STOPPED")
        print("=" * 55)
        print()

        print(
            f"Stopped simulation with {len(pcs)} virtual PC(s)."
        )


def main():

    num_pcs = 1

    # Allows:
    # python simulator.py 5
    # python simulator.py 20

    if len(sys.argv) > 1:

        try:

            num_pcs = int(
                sys.argv[1]
            )

        except ValueError:

            print(
                "Invalid number of PCs."
            )

            sys.exit(1)

    # --------------------------------
    # Validate number
    # --------------------------------

    if num_pcs < 1:

        print(
            "Number of PCs must be greater than 0."
        )

        sys.exit(1)

    run_simulator(
        num_pcs
    )


if __name__ == "__main__":

    main()