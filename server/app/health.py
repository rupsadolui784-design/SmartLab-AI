import numpy as np
from sklearn.ensemble import IsolationForest


# ============================================================
# SMARTLAB AI - ADAPTIVE HEALTH & PREDICTIVE MAINTENANCE
# ============================================================


def train_anomaly_model(history):
    """
    Train Isolation Forest using historical CPU, RAM and Disk
    utilization data.

    history:
        List of dictionaries containing:
        cpu_percent, ram_percent, disk_percent
    """

    if not history or len(history) < 10:
        return None

    X = []

    for item in history:
        X.append([
            float(item.get("cpu_percent", 0)),
            float(item.get("ram_percent", 0)),
            float(item.get("disk_percent", 0))
        ])

    X = np.array(X, dtype=float)

    model = IsolationForest(
        n_estimators=150,
        contamination=0.08,
        random_state=42
    )

    model.fit(X)

    return model


def calculate_ashi(cpu, ram, disk, anomaly):
    """
    Adaptive SmartLab Health Index.

    Higher score = healthier system.
    """

    cpu_score = max(0, 100 - cpu)

    ram_score = max(0, 100 - ram)

    # Disk becomes a major concern above 70%.
    if disk <= 70:
        disk_score = 100
    else:
        disk_score = max(
            0,
            100 - ((disk - 70) * 3)
        )

    # Resource-weighted health score.
    base_score = (
        cpu_score * 0.30 +
        ram_score * 0.30 +
        disk_score * 0.25 +
        100 * 0.15
    )

    # ML anomaly penalty.
    if anomaly < 0:
        base_score -= 12

    return round(
        max(0, min(100, base_score)),
        2
    )


def calculate_trend(history, key):
    """
    Determine whether a metric is increasing,
    decreasing or stable.
    """

    if not history or len(history) < 5:
        return "stable"

    values = [
        float(item.get(key, 0))
        for item in history[-10:]
    ]

    first = np.mean(values[:len(values) // 2])
    second = np.mean(values[len(values) // 2:])

    difference = second - first

    if difference > 8:
        return "increasing"

    if difference < -8:
        return "decreasing"

    return "stable"


def predict_issue(cpu, ram, disk, anomaly, history):
    """
    Predict the most likely performance problem and
    provide an actionable maintenance recommendation.
    """

    cpu_trend = calculate_trend(
        history,
        "cpu_percent"
    )

    ram_trend = calculate_trend(
        history,
        "ram_percent"
    )

    disk_trend = calculate_trend(
        history,
        "disk_percent"
    )


    # ========================================================
    # CRITICAL CONDITIONS
    # ========================================================

    if disk >= 95:
        return {
            "issue": "Critical disk capacity",
            "prediction": "Storage exhaustion may cause system instability",
            "action": "Immediately free disk space and remove unnecessary files.",
            "priority": "CRITICAL",
            "reason": "Disk utilization has reached a critical level."
        }


    if cpu >= 95 and ram >= 90:
        return {
            "issue": "Severe resource overload",
            "prediction": "System performance degradation is highly likely",
            "action": "Inspect CPU and memory intensive processes and close unnecessary applications.",
            "priority": "CRITICAL",
            "reason": "CPU and RAM are simultaneously operating at very high utilization."
        }


    # ========================================================
    # HIGH CPU
    # ========================================================

    if cpu >= 85:

        if cpu_trend == "increasing":
            return {
                "issue": "Increasing CPU overload",
                "prediction": "Continued CPU growth may lead to performance degradation",
                "action": "Identify high-CPU processes and investigate background applications or runaway programs.",
                "priority": "HIGH",
                "reason": "CPU utilization is high and the historical trend is increasing."
            }

        return {
            "issue": "High CPU utilization",
            "prediction": "Reduced system responsiveness may occur",
            "action": "Inspect CPU-intensive processes and close unnecessary applications.",
            "priority": "HIGH",
            "reason": "Current CPU utilization is above the recommended operating range."
        }


    # ========================================================
    # HIGH RAM
    # ========================================================

    if ram >= 85:

        if ram_trend == "increasing":
            return {
                "issue": "Increasing memory pressure",
                "prediction": "Memory exhaustion may occur if the trend continues",
                "action": "Identify memory-heavy processes and close unnecessary applications.",
                "priority": "HIGH",
                "reason": "RAM utilization is high and continues to increase."
            }

        return {
            "issue": "High memory utilization",
            "prediction": "System responsiveness may decrease",
            "action": "Check memory-heavy applications and reduce unnecessary background processes.",
            "priority": "HIGH",
            "reason": "RAM utilization is above the recommended operating range."
        }


    # ========================================================
    # DISK
    # ========================================================

    if disk >= 85:

        return {
            "issue": "High disk utilization",
            "prediction": "Storage capacity may become a future performance constraint",
            "action": "Remove unnecessary files and monitor available disk capacity.",
            "priority": "MEDIUM",
            "reason": "Disk utilization is approaching the critical threshold."
        }


    # ========================================================
    # ML ANOMALY
    # ========================================================

    if anomaly < 0:

        return {
            "issue": "Abnormal system behaviour",
            "prediction": "Potential performance anomaly detected",
            "action": "Review recent system activity and compare CPU, RAM and disk behaviour with historical readings.",
            "priority": "MEDIUM",
            "reason": "Isolation Forest detected a behaviour pattern that differs from historical observations."
        }


    # ========================================================
    # TREND-BASED PREDICTION
    # ========================================================

    if cpu_trend == "increasing" and ram_trend == "increasing":

        return {
            "issue": "Growing resource consumption",
            "prediction": "System health may decline if resource usage continues increasing",
            "action": "Monitor active processes and investigate applications responsible for the increasing resource usage.",
            "priority": "MEDIUM",
            "reason": "Both CPU and RAM utilization show an increasing historical trend."
        }


    if disk_trend == "increasing" and disk >= 70:

        return {
            "issue": "Increasing storage utilization",
            "prediction": "Available storage is gradually decreasing",
            "action": "Review large files and applications and plan storage cleanup.",
            "priority": "LOW",
            "reason": "Disk utilization is increasing over historical readings."
        }


    # ========================================================
    # HEALTHY
    # ========================================================

    return {
        "issue": "No significant issue detected",
        "prediction": "System is expected to remain stable",
        "action": "Continue normal monitoring and preventive maintenance.",
        "priority": "LOW",
        "reason": "Current resource usage and historical behaviour are within normal operating conditions."
    }


def analyze(cpu, ram, disk, history=None):
    """
    Main SmartLab AI analysis function.

    Returns:
        ASHI health score
        anomaly score
        recommendation
        complete AI analysis
    """

    if history is None:
        history = []


    # ========================================================
    # TRAIN ML MODEL
    # ========================================================

    model = train_anomaly_model(history)


    # ========================================================
    # ANOMALY DETECTION
    # ========================================================

    if model is not None:

        current = np.array([
            [cpu, ram, disk]
        ])

        anomaly = float(
            model.predict(current)[0]
        )

        decision = float(
            model.decision_function(current)[0]
        )

        # Convert model decision into an easy-to-read
        # confidence-like indicator.
        confidence = round(
            max(
                0,
                min(
                    100,
                    50 + abs(decision) * 100
                )
            ),
            1
        )

    else:

        # Not enough history for adaptive training.
        anomaly = 0.0
        confidence = 50.0


    # ========================================================
    # ASHI
    # ========================================================

    score = calculate_ashi(
        cpu,
        ram,
        disk,
        anomaly
    )


    # ========================================================
    # PREDICTIVE ANALYSIS
    # ========================================================

    prediction = predict_issue(
        cpu,
        ram,
        disk,
        anomaly,
        history
    )


    # ========================================================
    # FINAL RECOMMENDATION
    # ========================================================

    recommendation = prediction["action"]


    return {
        "health_score": score,
        "anomaly_score": anomaly,
        "ai_confidence": confidence,

        "issue": prediction["issue"],
        "predicted_problem": prediction["prediction"],
        "recommended_action": prediction["action"],
        "priority": prediction["priority"],
        "reason": prediction["reason"],

        "cpu_trend": calculate_trend(
            history,
            "cpu_percent"
        ),

        "ram_trend": calculate_trend(
            history,
            "ram_percent"
        ),

        "disk_trend": calculate_trend(
            history,
            "disk_percent"
        ),

        "recommendation": recommendation
    }