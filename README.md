# WATAN Auto Refinish Paint

Monorepo for the WATAN automotive paint platform.

## Applications

| Folder | Stack | Purpose |
| --- | --- | --- |
| `mobile-app/` | React Native + Expo | Customer onboarding and login |
| `backend/` | Python + FastAPI | Authentication and customer approval API |
| `web-app/` | React + Vite | Admin and Sales portal |

## Current phase

This phase covers:

- Mobile landing, login, signup, pending approval, and customer home
- FastAPI authentication, JWT, and Admin approval APIs
- Web Admin approval and Sales role-based access

Not included yet: PostgreSQL/Supabase, paint products, tinters, formulas, or mixing tools.

**Important:** customer and staff records are stored in process memory. Restarting the backend clears registrations. Do not treat this as persistent customer storage.

## Development credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@watanpaint.com` | `Admin@123` |
| Sales | `sales@watanpaint.com` | `Sales@123` |

New customers register from the mobile app and remain `pending` until an Admin approves them.

## Ports used in this workspace

Port `8000` is occupied by another local API, so WATAN uses:

- Backend: `8001`
- Web: `5174`
- Mobile Expo: `8081`

## Run

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8001
```

`--host 0.0.0.0` is required so a physical phone can reach the API.

### Web app

```bash
cd web-app
copy .env.example .env
npm install
npm run dev
```

Open [http://localhost:5174](http://localhost:5174).

### Mobile app

```bash
cd mobile-app
copy .env.example .env
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_URL` to this computer's LAN IP, for example `http://192.168.1.8:8001`. Do not use `localhost` on a physical Expo Go device.

## Tests

```bash
cd backend
.venv\Scripts\python.exe -m pytest -q
```
