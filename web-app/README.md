# WATAN Web App

React + Vite portal for Admin and Sales users.

## Roles

- **Admin** can sign in, review registrations, approve or reject customers, and block or unblock accounts.
- **Sales** can sign in to a separate dashboard and cannot access Admin approval routes.

## Setup

```bash
copy .env.example .env
npm install
```

`VITE_API_URL` should point at the FastAPI server, for example `http://127.0.0.1:8001`.

## Run

```bash
npm run dev
```

The app starts at [http://localhost:5174](http://localhost:5174).

## Seeded accounts

- Admin: `admin@watanpaint.com` / `Admin@123`
- Sales: `sales@watanpaint.com` / `Sales@123`
