import subprocess
import sys
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent

SIMULATOR = (
    BASE_DIR
    / "simulation"
    / "simulator.py"
)

AGENT = (
    BASE_DIR
    / "client"
    / "agent.py"
)


def print_header():

    print()

    print("=" * 55)
    print("                 SMARTLAB AI")
    print("              MONITORING SYSTEM")
    print("=" * 55)

    print()


def get_number_of_pcs():

    while True:

        value = input(
            "Enter number of virtual PCs: "
        ).strip()

        try:

            number = int(value)

            if number >= 1:
                return number

            print(
                "Please enter a number greater than 0."
            )

        except ValueError:

            print(
                "Please enter a valid whole number."
            )


def start_simulator():

    number_of_pcs = (
        get_number_of_pcs()
    )

    print()

    print("=" * 55)
    print("                 SIMULATOR")
    print("=" * 55)

    print()

    print(
        f"Starting simulator with "
        f"{number_of_pcs} virtual PCs..."
    )

    print()

    try:

        subprocess.run(
            [
                sys.executable,
                str(SIMULATOR),
                str(number_of_pcs)
            ],
            cwd=SIMULATOR.parent
        )

    except KeyboardInterrupt:

        print()
        print(
            "Simulator stopped."
        )

    except Exception as e:

        print()
        print(
            f"Unable to start simulator: {e}"
        )


def start_real_monitoring():

    print()

    print("=" * 55)
    print("              REAL MONITORING")
    print("=" * 55)

    print()

    print(
        "Starting real PC monitoring..."
    )

    print(
        "Press CTRL+C to stop."
    )

    print()

    try:

        subprocess.run(
            [
                sys.executable,
                str(AGENT)
            ],
            cwd=AGENT.parent
        )

    except KeyboardInterrupt:

        print()
        print(
            "Real monitoring stopped."
        )

    except Exception as e:

        print()
        print(
            f"Unable to start real monitoring: {e}"
        )


def main():

    while True:

        print_header()

        print("[1] Simulator")
        print("[2] Real Monitoring")
        print("[3] Exit")

        print()

        choice = input(
            "Enter your choice: "
        ).strip()

        if choice == "1":

            start_simulator()

        elif choice == "2":

            start_real_monitoring()

        elif choice == "3":

            print()
            print(
                "Exiting SmartLab AI."
            )

            break

        else:

            print()
            print(
                "Invalid choice."
            )

            print(
                "Please select 1, 2, or 3."
            )


if __name__ == "__main__":

    main()