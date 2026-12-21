# WATAN monorepo

This repository contains three independent applications:

- `mobile-app/` — React Native Expo customer app
- `backend/` — FastAPI service
- `web-app/` — React + Vite web app

Keep Git configuration, shared documentation, and repository-level files at the root.

## Mobile app

Work from `mobile-app/`. Expo SDK versions change frequently. Check `mobile-app/package.json` and the matching Expo docs before changing native or Expo APIs.

```bash
cd mobile-app
npx expo install <package>
npx expo start
npx tsc --noEmit
```

Do not move `node_modules`, `.expo`, `.git`, or `.claude` between folders.

## Backend

Work from `backend/`. Keep API routes, schemas, models, services, and core configuration separated.

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

## Web app

Work from `web-app/`. Use React with JavaScript and JSX.

```bash
cd web-app
npm run dev
```

Do not add business workflows unless a task explicitly asks for them.
