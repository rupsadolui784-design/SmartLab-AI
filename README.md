# SmartLab AI
### Intelligent Digital Twin-Based Computer Laboratory Management System

## 1. Project Overview

SmartLab AI is an intelligent computer laboratory management system that combines **Machine Learning (ML), Google's Gemini API (Large Language Model), and Digital Twin technology** to monitor computer systems, evaluate laboratory health, detect unusual system behaviour, and provide AI-assisted diagnostic insights.

The system collects computer performance metrics over an existing local Wi-Fi/LAN network and presents them through an interactive dashboard.

SmartLab AI combines two important forms of intelligence:

- **Machine Learning:** Analyses monitored system metrics, evaluates computer health, and identifies unusual behaviour.
- **Google Gemini API:** Uses available monitoring information and ML results to generate natural-language diagnostic explanations and recommendations.

The application supports two operating modes: **Real Monitoring Mode** and **Simulation Mode**.

## 2. Visual Preview

The following screenshots showcase the SmartLab AI application and its major interfaces.

### Main Dashboard
![SmartLab AI Dashboard](screenshots/dashboard.png)

### Digital Twin
![Digital Twin](screenshots/digital-twin.png)

### AI & Predictive Maintenance
![AI and Predictive Maintenance](screenshots/ai-predictive-maintenance.png)

### Computers Monitoring
![Computers Monitoring](screenshots/computers.png)

### Alerts
![Alerts](screenshots/alerts.png)

### Monitoring Selection
![Monitoring Selection](screenshots/monitoring-selection.png)

### Login Interface
![Login Interface](screenshots/login.png)

> Screenshots are stored in the `screenshots/` directory of this repository.

## 3. Project Objectives

- Monitor multiple computers connected to the same local network.
- Represent monitored computers through a digital-twin-based interface.
- Evaluate computer and laboratory health using the Adaptive SmartLab Health Index (ASHI).
- Apply Machine Learning techniques to identify unusual system behaviour.
- Generate AI-assisted diagnostic explanations using Google's Gemini API.
- Provide a centralized dashboard for monitoring laboratory computers.
- Support both real-time monitoring and simulated monitoring environments.

## 4. Key Features

### 4.1 Digital Twin-Based Monitoring

- Digital representations of monitored computers.
- Centralized monitoring of computer performance.
- System health visualization through an interactive dashboard.
- Monitoring of parameters such as CPU usage, RAM usage, disk usage, network activity, uptime, and system status.

### 4.2 Machine Learning Integration

SmartLab AI incorporates Machine Learning to support intelligent system monitoring.

**Adaptive SmartLab Health Index (ASHI)**

ASHI evaluates the health of monitored computers using available system metrics and contributes to the overall laboratory health assessment.

**Isolation Forest Anomaly Detection**

The Isolation Forest algorithm is used to identify unusual patterns in monitored system behaviour. This helps highlight potentially abnormal system conditions for further investigation.

Machine Learning results are used alongside system monitoring information to support health evaluation, anomaly identification, and alerts.

### 4.3 Google Gemini API Integration

Google Gemini is integrated as the Large Language Model (LLM) component of SmartLab AI.

Its purpose is to make monitoring results easier to understand by generating AI-assisted diagnostic explanations and recommendations.

The integration:

- Receives relevant monitoring information through the backend.
- Uses available system metrics and ML-related results as context.
- Generates natural-language explanations of detected conditions.
- Provides recommendations that can help users understand potential system issues.

**Important:** Machine Learning performs the relevant health evaluation and anomaly detection. Gemini provides language-based explanations and recommendations; it does not replace the ML component.

### 4.4 Laboratory Management

- Centralized computer monitoring.
- Computer status and health information.
- Alert management.
- Reports and monitoring summaries.
- Different application interfaces for Admin, Teacher, and Technician roles.

### 4.5 Two Operating Modes

SmartLab AI supports two ways of monitoring a computer laboratory:

1. Real Monitoring Mode
2. Simulation Mode

These modes allow the application to be used with actual computers or in a simulated environment.

## 5. Operating Modes

### 5.1 Real Monitoring Mode

Real Monitoring Mode is used to monitor actual physical computers connected to the same Wi-Fi/LAN network.

**How it works:**

1. The central computer runs the SmartLab AI backend and dashboard.
2. The monitoring client is configured and started on each computer that needs to be monitored.
3. Each client collects system performance metrics.
4. The collected information is sent to the central backend through the local network.
5. The dashboard displays the monitored computers and their system information.
6. ML-based analysis and Gemini-assisted explanations support intelligent monitoring.

**Requirements:**

- A central computer running the SmartLab AI backend.
- Other computers connected to the same local network.
- Python installed on the computers running the monitoring client.
- The monitoring client configured with the central computer's LAN IP address.
- Network connectivity between the clients and the backend.

### 5.2 Simulation Mode

Simulation Mode allows SmartLab AI to demonstrate its monitoring functionality without requiring multiple physical computers.

The application generates simulated computer metrics and uses them to demonstrate the monitoring dashboard and related functionality.

**How it works:**

1. Start the SmartLab AI application.
2. Log in to the application.
3. Navigate to the Monitoring Selection screen.
4. Select **Simulator Mode**.
5. The application automatically starts the simulator through its existing backend workflow.
6. Simulated computer information becomes available for monitoring through the dashboard.

**Important:** Users do not need to run `simulation/simulator.py` manually. The simulator is started automatically after selecting Simulator Mode.

Simulation Mode is useful for demonstrations, testing, and environments where physical laboratory computers are not available.

## 6. Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python, FastAPI |
| Database | SQLite |
| Machine Learning | Scikit-learn, Isolation Forest |
| Large Language Model | Google Gemini API |
| AI Integration | Google Gen AI SDK |
| System Monitoring | Python, psutil |
| Data Processing | NumPy, Pandas |
| Communication | HTTP APIs over local Wi-Fi/LAN |

## 7. System Architecture

SmartLab AI follows a centralized monitoring architecture.

### Real Monitoring Architecture

```text
       COMPUTER LAB
             |
     Local Wi-Fi / LAN
             |
     -------------------
     |        |        |
  Client 1  Client 2  Client 3
     |        |        |
     -------------------
             |
       FastAPI Backend
             |
     -------------------
     |        |        |
  Database   ML     Gemini API
             |
       React Dashboard
             |
       Admin / Teacher /
         Technician
```

### Simulation Architecture

```text
      SmartLab AI Application
                |
       Monitoring Selection
                |
          Simulator Mode
                |
       Automatic Simulator
             Startup
                |
       Simulated Computer
             Metrics
                |
        FastAPI Backend
                |
       ML / AI Processing
                |
        React Dashboard
```

## 8. Repository Structure

```text
SmartLab-AI/
│
├── client/
│   ├── agent.py
│   ├── config.json
│   ├── requirements.txt
│   └── start_agent.bat
│
├── dashboard/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── server/
│   ├── app/
│   ├── generated_reports/
│   ├── requirements.txt
│   └── ...
│
├── simulation/
│   └── simulator.py
│
├── screenshots/
│   ├── dashboard.png
│   ├── digital-twin.png
│   ├── ai-predictive-maintenance.png
│   ├── computers.png
│   ├── alerts-reports.png
│   ├── monitoring-selection.png
│   └── login.png
│
├── .gitignore
└── README.md
```

The repository contains the monitoring client, frontend dashboard, backend application, simulation module, and application screenshots. Local environment files, virtual environments, generated reports, and other machine-specific files are excluded from version control.

## 9. System Requirements

Before setting up SmartLab AI, ensure the following are available:

- Windows operating system for the documented client startup procedures.
- Python installed on the central computer and monitoring clients.
- Node.js and npm for the frontend.
- Git for cloning the repository.
- An active local Wi-Fi/LAN network for Real Monitoring Mode.
- A Google Gemini API key for Gemini-powered explanations.

The required Python packages are listed in the respective `requirements.txt` files.

## 10. Installation and Setup

### 10.1 Clone the Repository

Open a terminal and execute:

```bash
git clone https://github.com/rupsadolui784-design/SmartLab-AI.git
```

Navigate to the project directory:

```bash
cd SmartLab-AI
```

### 10.2 Backend Setup

Navigate to the server directory:

```bash
cd server
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\activate
```

Install the backend dependencies:

```bash
pip install -r requirements.txt
```

### 10.3 Configure the Gemini API Key

Create a `.env` file inside the `server` directory.

Add the following configuration:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Replace `your_gemini_api_key` with your own Google Gemini API key.

**Security:** Never upload the `.env` file or expose your API key in the frontend or public repository.

### 10.4 Start the Backend

From the `server` directory, execute:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The backend will be available on port `8000`.

The `0.0.0.0` host setting allows the backend to accept connections through the computer's network interfaces. Ensure that the appropriate firewall rules permit the required local network connections.

### 10.5 Frontend Setup

Open another terminal and navigate to the dashboard directory:

```bash
cd dashboard
```

Install the frontend dependencies:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

Open the local address displayed by Vite in your browser.

### 10.6 Monitoring Client Setup

For Real Monitoring Mode, the monitoring client must be configured on every physical computer that needs to be monitored.

On each client computer:

1. Obtain the SmartLab AI project files.
2. Navigate to the `client` directory.
3. Install the client dependencies:

```bash
pip install -r requirements.txt
```

4. Open `config.json`.
5. Update the `server_url` with the central server computer's LAN IP address.

Example:

```json
{
    "server_url": "http://192.168.1.10:8000",
    "interval_seconds": 5,
    "request_timeout_seconds": 5,
    "event_check_interval_seconds": 60
}
```

Replace `192.168.1.10` with the actual LAN IP address of the computer running the SmartLab AI backend.

**Important:** Do not use `127.0.0.1` or `localhost` as the server address on another computer. Those addresses refer to that other computer itself, not the central server.

The monitoring client can be started using the supplied `start_agent.bat` file.

## 11. Automatically Start the Monitoring Client on Windows

In Real Monitoring Mode, the monitoring client needs to run on every computer that is being monitored.

Instead of manually starting the client every time, Windows provides two convenient methods to launch the batch file automatically.

The supplied batch file is:

```text
client/start_agent.bat
```

Before configuring automatic startup, ensure that:

- The client dependencies are installed.
- `config.json` contains the correct central server address.
- The batch file works when started manually.
- The client computer can communicate with the central server.

### Method 1: Using Windows Task Scheduler

Task Scheduler can automatically execute the monitoring batch file when a computer starts or when a user logs in.

**Step 1: Open Task Scheduler**

1. Press `Windows + R`.
2. Type:

```text
taskschd.msc
```

3. Press Enter.

**Step 2: Create a Task**

1. Select **Create Task** from the right-side Actions panel.
2. Enter a task name, for example:

```text
SmartLab AI Monitoring Client
```

3. Add a description if required.

**Step 3: Configure the Trigger**

1. Open the **Triggers** tab.
2. Select **New**.
3. Choose one of the following:
   - **At startup:** Starts the task when Windows starts.
   - **At log on:** Starts the task when a user logs in.
4. Save the trigger.

**Step 4: Configure the Action**

1. Open the **Actions** tab.
2. Select **New**.
3. Choose **Start a program**.
4. In the Program/script field, browse to the full path of `start_agent.bat`.

Example:

```text
C:\SmartLab-AI\client\start_agent.bat
```

5. In the **Start in (optional)** field, enter the client directory:

```text
C:\SmartLab-AI\client
```

Use the actual directory where the project is installed on that computer.

**Step 5: Configure Additional Settings**

- Review the Conditions and Settings tabs.
- Configure the task to suit the computer's startup and power settings.
- If the task needs elevated permissions, configure the appropriate privileges.

**Step 6: Save and Test**

1. Click OK to save the task.
2. Locate the newly created task in Task Scheduler.
3. Right-click it and select **Run**.
4. Verify that the monitoring client starts and connects to the backend.

### Method 2: Using the Windows Startup Folder

The Startup Folder provides a simpler way to launch the monitoring client whenever a user logs into Windows.

**Step 1: Open the Startup Folder**

1. Press `Windows + R`.
2. Type:

```text
shell:startup
```

3. Press Enter.

Windows will open the Startup folder for the currently logged-in user.

**Step 2: Create a Shortcut**

1. Navigate to the project's `client` directory.
2. Locate `start_agent.bat`.
3. Right-click the file and select **Create shortcut**.
4. Copy the shortcut.

**Step 3: Add the Shortcut to Startup**

Paste the shortcut into the Startup folder opened earlier.

**Step 4: Test Automatic Startup**

1. Restart the computer or sign out and sign in again.
2. Windows should execute the batch file automatically.
3. Verify that the monitoring client starts and connects to the central server.

### Comparison of Both Methods

| Feature | Task Scheduler | Startup Folder |
|---|---|---|
| Setup | More configuration | Simple |
| Startup trigger | System startup or user logon | User logon |
| Additional settings | Available | Limited |
| Suitable for | More controlled startup configuration | Simple automatic startup |

**Recommendation:** Task Scheduler is useful when more control over startup behaviour is required. The Startup Folder is suitable for a straightforward user-login-based launch.

**Note:** If the computer starts before the network or backend is available, the client may not connect immediately. Verify the client behaviour and configure appropriate retry or startup settings where supported.

## 12. Running SmartLab AI

Once the required setup is complete:

1. Start the backend on the central computer.
2. Start the frontend.
3. Open the application in a browser.
4. Log in using an account configured for the application.
5. Navigate to the Monitoring Selection screen.
6. Select the required operating mode.

**For Real Monitoring Mode:**

- Ensure that the monitoring clients are running on the physical computers.
- Verify that they are connected to the central backend.
- Monitor their information through the dashboard.

**For Simulation Mode:**

- Select Simulator Mode.
- Allow the application to start the simulator automatically.
- View the simulated computers through the dashboard.

## 13. Environment Configuration and Security

SmartLab AI uses environment-specific configuration files and local settings.

- Keep API keys in the backend `.env` file.
- Do not commit `.env` files to GitHub.
- Do not hardcode API keys in frontend source files.
- Keep generated reports and local database files out of the public repository where configured by `.gitignore`.
- Configure the monitoring clients with the correct LAN server address.
- Do not expose the development backend directly to the public internet.

**Security consideration:** The application is designed for a local laboratory network. Before deploying it in a public or untrusted network, authentication and authorization must be enforced across backend endpoints, and CORS and network access must be restricted appropriately.

## 14. Troubleshooting

| Issue | Things to Check |
|---|---|
| Client cannot connect to backend | Verify the server LAN IP, port, firewall, and network connection. |
| Client is not appearing on dashboard | Check whether the monitoring agent is running and sending data. |
| Gemini explanations are unavailable | Verify the backend `.env` file, API key, and Gemini API configuration. |
| Backend fails to start | Check the virtual environment and backend dependencies. |
| Frontend fails to start | Check Node.js installation and run `npm install` again if necessary. |
| Simulator does not start | Verify the application workflow and backend logs after selecting Simulator Mode. |
| Batch file does not start automatically | Verify the Task Scheduler action or Startup Folder shortcut and its file paths. |

## 15. Limitations

- Real Monitoring Mode requires computers to be connected to the same reachable local network.
- Monitoring depends on the client agent running on the respective computers.
- Simulation Mode uses generated metrics rather than actual hardware measurements.
- Gemini-powered explanations require a valid API key and an available API service.
- Anomaly detection identifies unusual patterns; it does not automatically establish the cause of a hardware failure.
- Public or untrusted network deployment requires additional security hardening.

## 16. Future Enhancements

Potential future improvements include:

- Enhanced anomaly detection and predictive maintenance.
- More detailed historical monitoring and trend analysis.
- Advanced reporting and analytics.
- Improved notification and alert mechanisms.
- Stronger authentication and authorization.
- Additional monitoring and diagnostic capabilities.

## 17. Project Information

**Project Name:** SmartLab AI

**Project Title:** Intelligent Digital Twin-Based Computer Laboratory Management System

**Core Technologies:** Machine Learning, Google Gemini API, Digital Twin Technology

**Repository:** [SmartLab AI – GitHub](https://github.com/rupsadolui784-design/SmartLab-AI)

SmartLab AI aims to make computer laboratory management more intelligent through centralized monitoring, Machine Learning-based analysis, and AI-assisted diagnostics.
