# Online PG Booking System

**Group Name:** VOID  
**Project Status:** Under Development  
**Repository:** [https://github.com/Chavda-Ravi/PG-Booking.git](https://github.com/Chavda-Ravi/PG-Booking.git)

## Project Description

A production-oriented web application designed to simplify PG accommodation discovery, property management, verification, online booking, payments, and communication between students and PG owners.

## User Roles

- **Student** — Discover PG accommodations, manage bookings, make payments, and communicate with PG owners.
- **PG Owner** — List and manage PG properties, handle verification, oversee bookings, and communicate with students.
- **Super Admin** — Manage platform operations, oversee verification workflows, and administer users and listings.

## Planned Technology Stack

- **Frontend:** React.js, Vite, TypeScript
- **Backend:** Node.js, Express.js, TypeScript
- **Database:** MongoDB Atlas
- **Caching:** Redis
- **Real-Time Communication:** Socket.IO
- **Containerization:** Docker
- **CI/CD:** GitHub Actions

## Initial setup

The React homepage uses an Express API connected to MongoDB through Mongoose. Configure a MongoDB Atlas database before starting the backend.

```text
frontend/
  index.html          Vite HTML entry
  src/
    main.tsx          Mounts React
    App.tsx           Homepage
    styles.css        Homepage styles
  vite.config.ts      React plugin and development port
backend/
  .env.example        Local configuration template
  src/
    config/env.ts     Loads environment variables
    config/database.ts Connects Mongoose to MongoDB
    routes/health.ts  Handles GET /api/health
    app.ts            Configures Express, CORS and routes
    server.ts         Starts the HTTP listener
```

Each app has its own npm manifest, lockfile and TypeScript configuration. Use Node.js 22.18 or later in the 22.x line and npm.

### Start the backend

From the repository root, open a terminal and run

```sh
cd backend
npm ci
```

Copy `.env.example` to `.env` using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux. In MongoDB Atlas, create a cluster and database user, allow your current IP address in Network Access, and obtain the driver connection string. Set `MONGODB_URI` in `backend/.env` to that URI, including the database name and database user credentials. Percent-encode special characters in the username and password. Keep `.env` private. The backend waits for the database connection before listening and exits if the connection fails. Start the API with

```sh
npm run dev
```

Open [the health endpoint](http://localhost:5000/api/health) to check the API. It returns `{"status":"ok","database":"connected"}` while connected. If the connection is lost after startup, it returns HTTP 503 with `{"status":"error","database":"disconnected"}`. To change ports, set `PORT` in the backend's `.env`. Set `FRONTEND_ORIGIN` to the frontend's exact origin, including its port, if you change the frontend address. Restart the API after editing the file.

### Start the frontend

Open a second terminal in the repository root and run

```sh
cd frontend
npm ci
npm run dev
```

Open [the homepage](http://localhost:5173) to see **Online PG Booking System**. Each development server watches its source files. Press Ctrl+C in its terminal to stop it.

### Build and run compiled output

Run `npm run build` in each app directory to check TypeScript and create its `dist/` folder. From `backend/`, run `npm start` to serve the compiled API. From `frontend/`, run `npm run preview` to preview the built site at the URL Vite prints.

## Development Team

- Ravi Chavda
- Viral Dafada
- Maulikkumar Patoliya
