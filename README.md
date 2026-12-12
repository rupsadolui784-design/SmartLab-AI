# SmartLab AI
### Intelligent Digital Twin-Based Computer Laboratory Management System

SmartLab AI is an intelligent computer laboratory management system that integrates **Machine Learning (ML), Google's Gemini API (Large Language Model), and Digital Twin technology** to monitor computer systems, evaluate laboratory health, detect unusual system behaviour, and generate AI-assisted diagnostic insights.

The system provides a centralized platform for monitoring computers connected through an existing local Wi-Fi/LAN network. It collects system-level metrics, processes monitoring data using Machine Learning techniques, and utilizes Google's Gemini API to generate contextual explanations and maintenance recommendations.

SmartLab AI supports two operating modes: **Real Monitoring Mode**, which monitors actual physical computers, and **Simulation Mode**, which uses automatically generated virtual computer metrics to demonstrate and test the system.

---

## Project Objectives

- Develop a Digital Twin representation of computers within a laboratory.
- Monitor system parameters such as CPU utilization, RAM usage, disk usage, uptime, network activity, and installed software.
- Evaluate computer health using the Adaptive SmartLab Health Index (ASHI).
- Apply Machine Learning techniques to identify anomalies and unusual system behaviour.
- Integrate Google's Gemini API to generate contextual explanations, possible causes, and maintenance recommendations.
- Provide a centralized dashboard for computer monitoring, alerts, issue management, and report generation.
- Support both physical computer monitoring and simulated laboratory environments.
- Demonstrate the practical integration of Machine Learning and Large Language Models in computer laboratory management.

---

## Key Features

### 1. Digital Twin-Based Monitoring

- Interactive digital representation of laboratory computers.
- Real-time collection and visualization of system metrics.
- Individual computer status and health information.
- Centralized monitoring through an interactive dashboard.
- Support for physical and simulated computer environments.

### 2. Machine Learning-Based Analysis

- Adaptive SmartLab Health Index (ASHI) for evaluating computer health.
- Isolation Forest-based anomaly detection.
- Identification of unusual system resource-utilization patterns.
- Computer health evaluation and risk classification.
- ML-driven insights to support predictive maintenance.

### 3. Google Gemini API Integration

- Integration with Google's Gemini Large Language Model.
- Contextual analysis of computer metrics and existing ML analysis.
- Natural-language explanations of detected system conditions.
- Identification of possible causes of unusual behaviour.
- AI-generated troubleshooting recommendations.
- Preventive maintenance suggestions.

**How ML and LLM work together:**

Machine Learning evaluates computer health and identifies unusual behaviour using monitoring data. Google's Gemini API complements this analysis by interpreting the available metrics and results and generating understandable explanations and recommendations.

The ML component performs the health evaluation and anomaly detection, while Gemini provides an additional natural-language interpretation layer.

### 4. Laboratory Management

- Computer inventory and monitoring.
- Alerts and notification management.
- Issue reporting and tracking.
- User authentication and role-based application interfaces.
- Report generation and report archive.
- Centralized laboratory monitoring.

### 5. Operating Modes

SmartLab AI provides two operating modes that allow the system to be demonstrated and used in different laboratory environments.

#### A. Real Monitoring Mode

Real Monitoring Mode monitors actual physical computers connected to the same local Wi-Fi/LAN network.

Features:

- Uses a Python monitoring client installed on participating computers.
- Collects actual system metrics such as CPU, RAM, disk usage, uptime, and network activity.
- Sends monitoring information to the central FastAPI backend.
- Displays connected computers and their current status through the Digital Twin dashboard.
- Supports computer health evaluation, anomaly detection, alerts, and AI-assisted insights.

**Workflow:**

Physical Computers → Monitoring Client → Local Wi-Fi/LAN → FastAPI Backend → ML Analysis → Gemini Insights → React Dashboard

#### B. Simulation Mode

Simulation Mode provides a virtual laboratory environment using automatically generated computer metrics.

Features:

- Uses the integrated computer simulator.
- Automatically starts the simulation process through the application's existing workflow when Simulation Mode is selected.
- Generates virtual computer metrics for monitoring and analysis.
- Allows users to explore the Digital Twin dashboard without requiring multiple physical computers.
- Supports demonstration and testing of the monitoring and AI-analysis workflow.

**Important:** Users do not need to execute `simulation/simulator.py` manually. The application manages simulator startup through its existing backend workflow.

Both operating modes are designed to demonstrate the SmartLab AI monitoring and analysis capabilities using their respective sources of computer metrics.

---

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| Database | SQLite |
| Machine Learning | Scikit-learn, Isolation Forest |
| LLM Integration | Google Gemini API, Google Gen AI SDK |
| System Monitoring | Python, psutil |
| Data Processing | NumPy |
| Communication | REST API, HTTP, Local Wi-Fi/LAN |

---

## System Architecture

```text
              OPERATING MODES
                     |
          +----------+----------+
          |                     |
          v                     v
    REAL MONITORING         SIMULATION
          |                     |
    Physical Computers     Virtual Computers
          |                     |
    Python Monitoring      Integrated Simulator
       Client                    |
          |                     |
          +----------+----------+
                     |
                     v
             LOCAL WI-FI / LAN
                     |
                     v
             FASTAPI BACKEND
                     |
          +----------+----------+
          |                     |
          v                     v
     MACHINE LEARNING       GOOGLE GEMINI API
          |                     |
     ASHI Evaluation       LLM-Based Analysis
     Anomaly Detection     Explanations
     Health Assessment     Recommendations
          |                     |
          +----------+----------+
                     |
                     v
              SQLITE DATABASE
                     |
                     v
              REACT DASHBOARD
                     |
          +----------+----------+
          |          |          |
          v          v          v
       DIGITAL     ALERTS     REPORTS
        TWIN       & ISSUES
```

---

## Repository Structure

```text
SmartLab-AI/
|
|-- client/
|   |-- agent.py
|   |-- config.json
|   |-- requirements.txt
|   |-- start_agent.bat
|
|-- dashboard/
|   |-- public/
|   |   |-- images/
|   |
|   |-- src/
|   |   |-- components/
|   |   |-- pages/
|   |   |-- services/
|   |
|   |-- index.html
|   |-- package.json
|   |-- package-lock.json
|
|-- server/
|   |-- app/
|   |-- generated_reports/
|   |-- requirements.txt
|   |-- .gitignore
|   |-- .env.example
|
|-- simulation/
|   |-- simulator.py
|
|-- .gitignore
|-- README.md
```

---

## Requirements

Before setting up SmartLab AI, ensure the following are installed:

- Windows 10/11 or a compatible operating system.
- Python 3.10 or later, subject to dependency compatibility.
- Node.js and npm.
- Git.
- A Google Gemini API key for LLM-powered insights.
- A local Wi-Fi/LAN connection for Real Monitoring Mode.

---

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/rupsadolui784-design/SmartLab-AI.git
cd SmartLab-AI
```

### 2. Configure the Backend

Navigate to the server directory:

```powershell
cd server
```

Create and activate a Python virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install the backend dependencies:

```powershell
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `server/` directory.

You can use the provided `.env.example` file as a template.

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Replace the placeholder with your own Google Gemini API key.

**Never upload your actual `.env` file or API key to GitHub.**

### 4. Start the Backend Server

From the `server/` directory, run:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The backend will be available at:

```text
http://127.0.0.1:8000
```

FastAPI interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

For other computers connected to the same network, use the server computer's local IP address instead of `127.0.0.1`.

### 5. Configure the Monitoring Client

This step is required for Real Monitoring Mode.

Open `client/config.json` and configure the backend server address.

Example:

```json
{
    "server_url": "http://SERVER_IP:8000",
    "interval_seconds": 5,
    "request_timeout_seconds": 5,
    "event_check_interval_seconds": 60
}
```

Replace `SERVER_IP` with the local IP address of the computer running the backend.

Install the client dependencies:

```powershell
cd client
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Run the monitoring client:

```powershell
python agent.py
```

Install and run the monitoring client on each physical computer that needs to be monitored.

### 6. Start the Frontend Dashboard

Open a separate terminal and navigate to the dashboard directory:

```powershell
cd dashboard
```

Install the frontend dependencies:

```powershell
npm install
```

Start the development server:

```powershell
npm run dev
```

Open the local URL displayed by Vite in your browser.

### 7. Select an Operating Mode

After starting the application and logging in, users can select the desired monitoring mode.

- **Real Monitoring:** Monitors physical computers connected through the local network.
- **Simulation:** Automatically starts the integrated simulator and generates virtual computer metrics.

No separate manual simulator execution is required.

---

## Environment Configuration and Security

Certain files are intentionally excluded from the public repository because they contain private credentials, local runtime information, or machine-specific data.

| Excluded File or Directory | Purpose |
|---|---|
| `server/.env` | Stores the private Google Gemini API key |
| `.venv/` | Local Python virtual environments |
| `node_modules/` | Installed frontend dependencies |
| `*.db` | Local SQLite database files |
| `client/computer_id.txt` | Machine-specific computer identifier |
| `client/last_event_record_id_*.txt` | Local event-tracking information |
| Generated report files | Runtime-generated PDF reports and archives |

These files are created or configured locally when setting up the application.

**Security Considerations:**

- Obtain your own Google Gemini API key and configure it in `server/.env`.
- Never commit API keys, passwords, or other sensitive credentials.
- The application is designed as a local-network prototype.
- The current backend should not be exposed directly to the public internet without additional authentication, authorization, and network-security measures.
- Computer metrics sent to Google's Gemini API are processed through an external service. Consider data privacy before using the integration with sensitive systems.

---

## Current Project Scope and Limitations

- The current implementation supports local-network monitoring and simulation.
- ASHI is used for computer health evaluation.
- Isolation Forest is used for anomaly detection.
- Gemini provides natural-language explanations and recommendations based on available monitoring information.
- The system supports physical and simulated computer environments.
- SQLite is used for local data storage.
- The current implementation is a prototype intended for laboratory monitoring and demonstration.

---

## Future Enhancements

- Integration of a validated supervised machine learning model for computer failure prediction when sufficient historical failure and maintenance-labelled data becomes available.
- Enhanced authentication and role-based API authorization.
- Automated monitoring client deployment.
- Expanded laboratory analytics and maintenance reporting.
- Improved scalability for larger computer laboratories.
- Additional predictive maintenance capabilities.

---

## Project Information

**Project Name:** SmartLab AI

**Category:** Artificial Intelligence / Machine Learning / Digital Twin

**Architecture:** Client-Server, Local Network

**Primary AI Technologies:** Scikit-learn and Google Gemini API

**Repository:** [SmartLab AI – GitHub](https://github.com/rupsadolui784-design/SmartLab-AI)
