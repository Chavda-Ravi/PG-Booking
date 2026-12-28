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

- **Frontend:** React.js, Vite, JavaScript (JSX), React Router and Lucide React
- **Backend:** Node.js, Express.js, JavaScript (ES modules)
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
    main.jsx          Mounts React
    App.jsx           Homepage
    styles.css        Homepage styles
  tests/              Frontend tests (Vitest)
  vite.config.js      React plugin and development port
backend/
  .env.example        Local configuration template
  src/
    config/env.js     Loads environment variables
    config/database.js Connects Mongoose to MongoDB
    routes/health.js  Handles GET /api/health
    app.js            Configures Express, CORS and routes
    server.js         Starts the HTTP listener
  tests/              Backend tests (Node.js), grouped by layer
```

Each app has its own npm manifest and lockfile. Use Node.js 22.18 or later in the 22.x line and npm.

### Start the backend

From the repository root, open a terminal and run

```sh
cd backend
npm ci
```

Copy `.env.example` to `.env` using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux. In MongoDB Atlas, create a cluster and database user, allow your current IP address in Network Access, and obtain the driver connection string. Set `MONGODB_URI` in `backend/.env` to that URI, including the database name and database user credentials. Percent-encode special characters in the username and password. Keep `.env` private. The backend waits for the database connection before listening and exits if the connection fails.

Set `JWT_SECRET` to a private, randomly generated value of at least 32 characters and `JWT_EXPIRES_IN_SECONDS` to a positive integer such as `3600`. To generate a secret locally, run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and place the result only in your backend `.env`. The backend refuses to start if either JWT setting is missing or invalid. Start the API with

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

Open [the homepage](http://localhost:5173) to use the registration form. The frontend calls `http://localhost:5000` by default. If the backend uses a different address, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` to the backend origin. Restart Vite after changing it. Each development server watches its source files. Press Ctrl+C in its terminal to stop it.

### Run the backend and build the frontend

From `backend/`, run `npm start` to serve the API directly with Node.js. From `frontend/`, run `npm run build` to create `dist/`, then run `npm run preview` to preview the built site at the URL Vite prints.

### Backend and frontend tests

From `backend/`, run `npm test` to run the error handling, model, registration, authentication API, Student profile API, and Super Admin provisioning tests with Node.js. The tests use mocked database operations and do not require MongoDB. From `frontend/`, run `npm test` to check registration, login, route protection, logout, and Student profile editing with a mocked API.

The User model stores roles as `student`, `pg_owner`, and `super_admin`, and account statuses as `active` or `suspended`. Email uniqueness is enforced by a MongoDB unique index, so the index must be built before duplicate emails can be rejected.

The model excludes password hashes from ordinary queries and removes them when Mongoose documents are serialized. Future API code must also remove the hash from any plain object produced by explicitly selecting it, such as a query using both `+passwordHash` and `lean()`.

### Registration

With MongoDB configured and both development servers running, open the frontend, fill in the form, select Student or PG Owner, and submit it. A successful registration creates an active user in MongoDB and displays a confirmation. Reusing the same email displays an error.

`POST /api/auth/register` accepts a JSON body with `name`, `email`, `phoneNumber`, `password`, and `role`. The public role values are `student` and `pg_owner`. Passwords must contain at least eight characters and fit within bcrypt's 72-byte UTF-8 limit. The API returns HTTP 201 with a message and safe user details, HTTP 400 for invalid input, or HTTP 409 for an existing email. The server builds the unique email index before accepting requests, which protects against simultaneous registrations. Existing duplicate emails must be resolved in MongoDB before the index can be created.

### Create the initial Super Admin

An authorized developer can run the command from a trusted interactive terminal. Install the backend dependencies and verify that `MONGODB_URI` in the backend environment points to the intended database. Use a MongoDB account with access to read and insert users and create the user indexes.

```sh
cd backend
npm run create-super-admin
```

Enter the account holder's name, email address, and phone number when prompted. Example values are `Example Admin`, `admin@example.com`, and `+1 202 555 0100`. Use a unique password of at least eight characters and at most 72 UTF-8 bytes. The command hides the password and confirmation as you type. Keep account credentials out of command arguments and configuration files.

If the email already belongs to an account, the command reports the duplicate and exits without changing the account. After successful provisioning, start the API and frontend with the API pointing to the same database. Open [the login page](http://localhost:5173/login) and enter the provisioned email and password. The app opens the Super Admin dashboard at `/dashboard/super_admin`.

### Login and logout

After registering, use the login link and enter the same email and password. The app opens the dashboard for the account's role. Refreshing the page restores the session after the API verifies it. Use **Log out** to return to the login page. Student and PG Owner accounts can be registered through the form. Super Admin accounts require separate provisioning.

`POST /api/auth/login` accepts JSON with `email` and `password` and returns a JWT, its lifetime in seconds, and safe user details. Send the JWT as `Authorization: Bearer <token>` to `GET /api/auth/me` or `GET /api/auth/dashboard/:role`, where the role is `student`, `pg_owner`, or `super_admin`. Protected endpoints verify the signature and expiry and check the current account status and role in MongoDB.

The browser stores the token in session storage for the current tab. Logout removes it from that tab and the client returns to login. Logout does not revoke an already issued token on the server, so a copied token can remain usable until it expires. Suspending or removing its user blocks protected requests immediately. JavaScript running in the page can access session storage, so protect the application from cross-site scripting.

### Student and PG Owner dashboards

Sign in with each role and follow the links in the top navigation bar. Select **PG Booking** to return to your dashboard. On smaller screens, open the menu beside the avatar. The current page has a green underline.

Select the avatar to see the signed-in name, email, **My Profile** and **Logout**. Check that Escape closes the dropdown and returns focus to the avatar. Test **Logout** from a section and reopen that URL to confirm that it redirects to login. Opening a dashboard link for another role while signed in returns you to your own dashboard. Sections still in development display a placeholder.

### Student profile

Student profiles reuse the name, email address, and phone number from the User document. College name and city are optional fields on the same document because each student has one profile. Existing accounts display empty fields until the student fills them in. Students can clear either optional field by saving it blank.

With both development servers running, sign in as a Student and select **My Profile**. Check that the current details appear and that email is read-only. Change the name, phone number, college name, and city, then select **Save Changes** and refresh to confirm the changes persisted. Try saving a phone number with fewer than seven digits to see the validation message. Select **Cancel** to restore the last saved details. Open `/dashboard/student/profile` after signing out, then as a PG Owner, to check that it redirects to login and the PG Owner dashboard respectively.

`GET /api/student/profile` returns the signed-in student's profile. `PATCH /api/student/profile` accepts one or more of `name`, `phoneNumber`, `collegeName`, and `city` and returns the updated profile. Send the session token in `Authorization: Bearer <token>`. The API takes the account ID from the session and rejects extra body fields such as email or an account ID. Both endpoints return HTTP 401 for a missing or invalid session and HTTP 403 for another role. Invalid updates return HTTP 400.

## Development Team

- Ravi Chavda
- Viral Dafada
- Maulikkumar Patoliya
