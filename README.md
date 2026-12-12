# SmartLab AI

An Intelligent Digital Twin for Computer Laboratory Management.

## Architecture
- `client/`: lightweight monitoring client installed on each physical lab PC.
- `server/`: FastAPI API, SQLite database for the prototype, ASHI scoring and anomaly detection.
- `dashboard/`: React dashboard showing the Digital Twin.
- `simulation/`: virtual-PC data generator for demonstration without physical PCs.

## 1. Start the server
```bash
cd server
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The API will be available at:
`http://SERVER_IP:8000`
and API documentation at:
`http://SERVER_IP:8000/docs`

## 2. Configure a physical PC client
Edit `client/config.json` and replace `SERVER_IP` with the IP address of the central server.

Then:
```bash
cd client
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python agent.py
```

For a real lab deployment, package the client as a Windows executable and later install it as a Windows Service.

## 3. Run the simulation
The simulator creates virtual computers and sends realistic changing metrics to the same server:
```bash
cd simulation
python simulator.py
```

## 4. Run the React dashboard
```bash
cd dashboard
npm install
npm run dev
```

Open the URL shown by Vite.

## Important
The first prototype uses SQLite so it can be started immediately. For the college lab deployment, PostgreSQL can replace SQLite without changing the overall architecture.

ASHI is initially an explainable health score combined with an Isolation Forest anomaly detector. A supervised failure-prediction model should only be trained after collecting real historical failure/maintenance labels.
