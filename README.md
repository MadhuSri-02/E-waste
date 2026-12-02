# ECOINTEL

ECOINTEL is a full-stack AI-assisted e-waste intelligence and recycling platform for India.

## Implemented features

- React/Vite responsive landing page and authenticated product dashboard
- Dark and light interface themes
- FastAPI REST API, SQLite database, JWT authentication and password hashing
- Local Pillow/OpenCV rule-based image-assisted classification
- Real image validation, upload limits and transparent AI failure responses
- E-waste collection tracking with status history UI
- Database-backed analytics
- Local SQLite recycling-centre discovery with clearly labelled demo records
- AI recycling chat and chat history
- Role-protected admin API

## Project structure

```text
frontend/  React application
backend/   FastAPI application
```

## Windows PowerShell setup

### Backend

```powershell
cd C:\Users\Prasanth\OneDrive\Desktop\Ewaste\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item ..\.env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Edit `backend\.env` only if you need to replace the local JWT signing secret:

```text
JWT_SECRET=use-a-long-random-local-secret
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

If PowerShell script activation is blocked:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
```

API documentation: http://localhost:8000/docs

### Frontend

Open a second PowerShell terminal:

```powershell
cd C:\Users\Prasanth\OneDrive\Desktop\Ewaste\frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173.

## Tests

```powershell
cd C:\Users\Prasanth\OneDrive\Desktop\Ewaste\backend
.\venv\Scripts\Activate.ps1
pytest -q
```

Frontend build:

```powershell
cd C:\Users\Prasanth\OneDrive\Desktop\Ewaste\frontend
npm run build
npm run lint
```

## API keys and external services

- No external API key is required.
- The recycling-centre database is local SQLite and contains only clearly labelled demo records.
- Those records are never presented as CPCB-authorized.
- Local classification is label-assisted and rule-based, not a trained generative or vision model.

## Safety and verification

- ECOINTEL never marks a device as recycled from a button click.
- Exterior photographs cannot confirm hidden internal components.
- The application does not encourage dismantling or unsafe battery handling.
- Recycling completions are user-reported tracking statuses.
- Material quantities and carbon savings are not invented.
