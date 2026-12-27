# MediOPD Care

MediOPD Care is a browser-based OPD receptionist dashboard built with plain HTML, CSS and JavaScript. A Node.js/Express server provides login sessions and serves the frontend.

The Java Spring Boot backend lives in the separate `MediOpdServer` project. `/api/*` requests are forwarded to the URL configured in `PYTHON_API_URL` (the variable name is kept for deployment compatibility).

## What is included

- Today's OPD queue and summary cards
- Patient lookup by phone, registration, and appointment booking
- Patient age and gender details
- Doctor availability with department/date filters and selectable time slots
- Patient history with visit, prescription, lab report and follow-up tabs
- Follow-up scheduling and saved reminder preferences
- Administrator workspace with a single doctor profile flow and optional individual doctor sign-in
- Separate Admin pages for people and access, reviews, and clinic activity
- Admin-configurable consultation and admission rooms, room capacity, and nurse/compounder roster
- Doctor admissions with automatic open-bed assignment, care team assignment, current admission list and discharge
- Doctor and receptionist start dates, next review dates, dated review history and reviewer attribution
- Last-30-day doctor patient/appointment totals and receptionist registrations/bookings
- Recent administration activity and clinic overview counts
- Appointment confirmation with a printable OPD ticket
- Sample doctors, patients and appointments

Follow-up SMS, email reminders and receipt emails are visual demo actions only. No messages or payments are sent or collected.

The initial room setup seeds consultation rooms from doctors' current room numbers, two 10-bed general wards, six single-patient AC rooms, and ten single-patient non-AC private rooms. Admin can change room names, types, AC status, capacity and availability. Doctors can admit registered patients and select an active nurse or compounder.

## Requirements

- Node.js 18 or newer
- Docker Desktop (for container use)
- The Java API if you want the `/api/*` data screens and admin workspace to work

## Run locally

For the full local setup, start PostgreSQL and the Java API first. In a terminal:

```bash
cd ../MediOpdServer
docker compose -f compose.yaml up --build
```

Then start the frontend from this project folder in a second terminal:

```bash
npm install
npm run start:local
```

Open <http://localhost:3000>. `start:local` explicitly points the frontend at `http://localhost:8000`, even if a Render URL is set in your shell. Check the Java API at <http://localhost:8000/api/health>.

The administrator login uses the default credentials `psskb` / `psskb`:

- Reception: `/login`
- Doctor: `/doctor/login`
- Administrator: `/admin/login`

Receptionist and doctor accounts are created in the Administrator workspace and do not have shared default passwords. Set the administrator credentials with environment variables if you want to change the default:

```bash
ADMIN_LOGIN_USERNAME=clinic-admin ADMIN_LOGIN_PASSWORD=strong-password npm start
```

Optional API proxy setting:

```bash
PYTHON_API_URL=https://mediopdserver.onrender.com npm start
```

Admin account creation, doctor management and dynamic staff sign-in use the administrator's existing Node session. The Java API verifies that session with the Node service, so no shared service token needs to be configured. The Java service uses its configured `DATABASE_URL` for persistent staff and activity records. When creating staff in the admin workspace, use a username that does not match one of the environment-configured login accounts.

Doctors can read clinic records and manage their own admissions; other doctor writes remain blocked. Administrator sign-in supports Remember Me. Sessions are stored in server memory and end when the Node process restarts. The administrator `psskb` / `psskb` credential is a public demo credential: override it before deploying anywhere public, and never use it with real patient information.

## Run with Docker

Build and start the web app:

```bash
docker compose up --build -d
```

Open <http://localhost:3000>. Stop it with:

```bash
docker compose down
```

To forward API requests to an API outside the container:

```bash
PYTHON_API_URL=https://mediopdserver.onrender.com docker compose up --build -d
```

Or create a `.env` file:

```text
PYTHON_API_URL=https://mediopdserver.onrender.com
ADMIN_LOGIN_USERNAME=psskb
ADMIN_LOGIN_PASSWORD=psskb
```

To run the Docker image directly:

```bash
docker build -t medicore .
docker run --rm -p 3000:3000 -e PYTHON_API_URL=https://mediopdserver.onrender.com medicore
```

## API behavior

The Node server forwards browser requests beginning with `/api/` to the Java API at `PYTHON_API_URL`. The Java API verifies administrator requests against the Node session before serving `/api/admin/*` routes.

- Local API URL: `http://localhost:8000`
- Render API URL: `https://mediopdserver.onrender.com`
- Health endpoint: `/api/health`

## Deploy a public demo

The included frontend `Dockerfile`, `start.sh`, and `render.yaml` deploy the Node website. The Java API has its own Render configuration in the `MediOpdServer` project. Admin requests are verified against the Node session, so there is no shared service token to configure. The Java service must have its PostgreSQL `DATABASE_URL` configured. Only the administrator has a demo default login; doctor and receptionist accounts must be created in the Admin workspace.

Render uses the `pod` environment configuration and the deployed Java API URL. Local mode uses the local Java API URL, so local requests and data do not go to Render.

## If something goes wrong

- **API data is unavailable**: set `PYTHON_API_URL` to the public URL of the external API and verify that `/api/health` is reachable.
- **Address already in use**: stop the process using port 3000 or set a different `PORT` environment variable.
- **Docker cannot reach a local API**: use an API URL reachable from the Docker container, not `localhost`, for an API running on the Docker host.

## Project map

```text
frontend/                 HTML, CSS and browser JavaScript
  index.html              Main page structure
  styles.css              Colors, layout and mobile styles
  app.js                  Browser entry point
  dashboard.js            Shared state, navigation and module setup
  modules/                OPD dashboard and workflow modules
server.js                 Node website server, sessions and API forwarder
Dockerfile                Node-only container image
start.sh                  Container startup script
docker-compose.yml        Local container configuration
render.yaml               Render web-service blueprint
DEPLOYMENT.md             Public deployment notes
UX_REVIEW.md              Accessibility and rollout review
```

## Beginner-friendly code notes

- Start with `frontend/index.html`, then `frontend/app.js` and `frontend/dashboard.js`.
- `Dashboard` owns shared page state; each file in `frontend/modules/` contains a page or workflow.
- The browser talks to Node on port 3000.
- Node forwards `/api/*` requests to the Java API configured by `PYTHON_API_URL`.

## Runtime configuration

The server runs locally at `http://localhost:3000` and forwards `/api/*` requests to the Java backend configured by `PYTHON_API_URL`.

```bash
npm start
```

For watch mode:

```bash
npm run dev
```

Useful environment variables:

- `PYTHON_API_URL`: Java backend URL; local mode defaults to `http://localhost:8000`, while Render sets the deployed Java API URL
- `PORT`: Node server port; defaults to `3000`
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: administrator credentials; default to `psskb`
