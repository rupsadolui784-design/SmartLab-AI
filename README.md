# SmartLab AI
### Intelligent Digital Twin-Based Computer Laboratory Management System

SmartLab AI is an intelligent computer laboratory management system that combines **Machine Learning, Google's Gemini API (Large Language Model), and Digital Twin technology** to monitor computer systems, evaluate laboratory health, detect unusual system behaviour, and provide AI-assisted diagnostic insights.

The system uses real-time computer metrics collected over an existing local Wi-Fi/LAN network. It presents the monitored computers through an interactive dashboard and combines ML-based analysis with Gemini-generated explanations to support laboratory administrators and technicians.

---

## Project Objectives

- Develop a Digital Twin representation of computers in a laboratory.
- Monitor system parameters such as CPU, RAM, disk usage, uptime, network activity, and installed software.
- Evaluate computer health using the Adaptive SmartLab Health Index (ASHI).
- Apply Machine Learning for anomaly detection and identification of unusual system behaviour.
- Integrate Google's Gemini API to generate contextual explanations and maintenance recommendations.
- Provide a centralized dashboard for monitoring computers, viewing alerts, managing issues, and generating reports.
- Support both real-computer monitoring and simulated computer environments.

## Key Features

### 1. Digital Twin-Based Monitoring
- Interactive representation of connected laboratory computers.
- Live system metric collection over the local network.
- Individual computer status and health information.
- Real-time monitoring dashboard.

### 2. Machine Learning-Based Analysis
- Adaptive SmartLab Health Index (ASHI) for evaluating computer health.
- Isolation Forest-based anomaly detection.
- Identification of unusual resource-utilization patterns.
- Health and risk information to support predictive maintenance.

### 3. Google Gemini API Integration
- LLM-powered analysis of computer metrics and existing risk information.
- Natural-language explanations of detected system conditions.
- Identification of possible causes.
- Recommended troubleshooting actions.
- Preventive maintenance suggestions.

**ML and LLM work together:** Machine Learning evaluates system behaviour, while Gemini translates the available metrics and analysis into understandable insights. Gemini does not independently determine or override the ML risk classification.

### 4. Laboratory Management
- Computer inventory and monitoring.
- Alerts and issue reporting.
- User roles and account management.
- Reports and report archive.
- Real monitoring and simulation modes.

### 5. Simulation Mode
- Generates virtual computer metrics.
- Demonstrates the monitoring and analysis workflow without requiring multiple physical computers.
- Uses the same backend and dashboard architecture.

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
       Physical Lab Computers
                |
        Monitoring Client
                |
          Local Wi-Fi/LAN
                |
                v
       FastAPI Backend Server
                |
       +--------+---------+
       |                  |
       v                  v
  ML Analysis       Gemini API
  ASHI & Anomaly    LLM Insights
  Detection         & Recommendations
       |                  |
       +--------+---------+
                |
                v
          SQLite Database
                |
                v
        React Dashboard
                |
       Monitoring & Reports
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
|   |-- src/
|   |-- package.json
|   |-- index.html
|
|-- server/
|   |-- app/
|   |-- generated_reports/
|   |-- requirements.txt
|   |-- .gitignore
|
|-- simulation/
|   |-- simulator.py
|
|-- launcher.py
|-- pictures.txt
|-- README.md
|-- .gitignore
```

---

## Requirements

- Windows 10/11 or a compatible operating system.
- Python 3.10 or later (use a version compatible with the installed dependencies).
- Node.js and npm.
- Git.
- Google Gemini API key for LLM-powered insights.
- Computers connected to the same local Wi-Fi/LAN for physical monitoring.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/rupsadolui784-design/SmartLab-AI.git
cd SmartLab-AI
```

### 2. Configure the backend

```powershell
cd server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create a `.env` file inside the `server/` directory:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Replace the placeholder with your own Gemini API key. Never upload this file to GitHub.

### 3. Start the backend server

From the `server/` directory, run:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The backend API will be available at:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

For access from another computer on the same network, use the server computer's local IP address.

### 4. Configure a physical computer client

Edit `client/config.json` and set `server_url` to the backend computer's local IP address.

For example:

```json
{
    "server_url": "http://SERVER_IP:8000",
    "interval_seconds": 5,
    "request_timeout_seconds": 5,
    "event_check_interval_seconds": 60
}
```

Install the client dependencies:

```powershell
cd client
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python agent.py
```

Run the client on each computer that needs to be monitored.

### 5. Run the simulator (optional)

```powershell
cd simulation
python simulator.py
```

The simulator generates virtual computer metrics for demonstration and testing.

### 6. Start the frontend dashboard

Open another terminal:

```powershell
cd dashboard
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

---

## Environment Configuration and Security

Some files are intentionally excluded from this repository because they contain private credentials, local runtime information, or machine-specific data.

| Excluded item | Purpose |
|---|---|
| `server/.env` | Stores the private Gemini API key |
| `.venv/` | Python virtual environment |
| `node_modules/` | Installed frontend dependencies |
| `*.db` | Local SQLite database |
| `client/computer_id.txt` | Local computer identifier |
| `client/last_event_record_id_*.txt` | Local event-tracking state |
| Generated report files | Runtime PDF reports and archives |

These files are created or configured locally when setting up the application.

**Important security considerations:**
- Obtain your own Gemini API key and store it in `server/.env`.
- Do not commit API keys, passwords, or other credentials.
- This project is designed as a local-network prototype.
- The current backend should not be exposed directly to the public internet without additional authentication, authorization, and network-security measures.
- Computer metrics sent to Gemini are processed through Google's API; consider data privacy before using the integration with sensitive systems.

---

## Current Project Scope and Limitations

- The current implementation supports local-network monitoring and simulation.
- ASHI and Isolation Forest provide health evaluation and anomaly detection.
- A supervised computer-failure prediction model would require sufficient historical failure and maintenance-labelled data before it can be trained and validated reliably.
- SQLite is used for the current prototype.

---

## Future Enhancements

- Integration of a validated supervised failure-prediction model when sufficient historical data becomes available.
- Enhanced role-based access control and API security.
- Automated deployment of monitoring clients.
- Expanded laboratory analytics and maintenance reporting.
- Improved scalability for larger computer laboratories.

---

## Project Information

**Project Name:** SmartLab AI  
**Category:** Artificial Intelligence / Machine Learning / Digital Twin  
**Architecture:** Client-Server, Local Network  
**Repository:** [SmartLab AI on GitHub](https://github.com/rupsadolui784-design/SmartLab-AI)
