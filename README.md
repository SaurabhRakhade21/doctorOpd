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
- Administrator workspace for doctor profiles, staff accounts, account activation and password resets
- Recent administration activity and clinic overview counts
- Appointment confirmation with a printable OPD ticket
- Sample doctors, patients and appointments

Follow-up SMS, email reminders and receipt emails are visual demo actions only. No messages or payments are sent or collected.

## Requirements

- Node.js 18 or newer
- Docker Desktop (for container use)
- The Java API if you want the `/api/*` data screens and admin workspace to work

## Run locally

From the project folder:

```bash
npm install
npm start
```

Open <http://localhost:3000>.

All three login pages use the default credentials `psskb` / `psskb`:

- Reception: `/login`
- Doctor: `/doctor/login`
- Administrator: `/admin/login`

Set the corresponding role-specific environment variables to change a role's credentials. For example:

```bash
LOGIN_USERNAME=reception-user LOGIN_PASSWORD=strong-password npm start
```

Optional API proxy setting:

```bash
PYTHON_API_URL=https://mediopdserver.onrender.com npm start
```

Admin account creation, doctor management and dynamic staff sign-in also require `ADMIN_SERVICE_TOKEN` to be set to the same private value in the Node frontend and Java API services. The Java service uses its configured `DATABASE_URL` for the persistent staff and activity records. When creating staff in the admin workspace, use a username that does not match one of the environment configured login accounts.

Doctor access is read-only. Administrator sign-in supports Remember Me. Sessions are stored in server memory and end when the Node process restarts. `psskb` / `psskb` is a public, shared demo credential: override it before deploying anywhere public, and never use it with real patient information.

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
ADMIN_SERVICE_TOKEN=replace-with-the-same-long-random-secret-in-both-services
LOGIN_USERNAME=psskb
LOGIN_PASSWORD=psskb
DOCTOR_LOGIN_USERNAME=psskb
DOCTOR_LOGIN_PASSWORD=psskb
ADMIN_LOGIN_USERNAME=psskb
ADMIN_LOGIN_PASSWORD=psskb
```

To run the Docker image directly:

```bash
docker build -t medicore .
docker run --rm -p 3000:3000 -e PYTHON_API_URL=https://mediopdserver.onrender.com medicore
```

## API behavior

The Node server forwards browser requests beginning with `/api/` to the Java API at `PYTHON_API_URL`. Admin routes are only forwarded with the service token after the Node server confirms an administrator session.

- Default API URL: `https://mediopdserver.onrender.com`
- Health endpoint: `/api/health`

## Deploy a public demo

The included frontend `Dockerfile`, `start.sh`, and `render.yaml` deploy the Node website. The Java API has its own Render configuration in the `MediOpdServer` project. Set `ADMIN_SERVICE_TOKEN` to the same long random secret in both Render services to enable the admin workspace and persistent staff sign-in. The Java service must also have its PostgreSQL `DATABASE_URL` configured. All roles default to `psskb` / `psskb`; replace those demo credentials before exposing a deployment.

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

- `PYTHON_API_URL`: Java backend URL; defaults to `https://mediopdserver.onrender.com`
- `ADMIN_SERVICE_TOKEN`: shared secret used by the Node frontend and Java API for administrator-only routes
- `PORT`: Node server port; defaults to `3000`
- `LOGIN_USERNAME` and `LOGIN_PASSWORD`: receptionist credentials; default to `psskb`
- `DOCTOR_LOGIN_USERNAME` and `DOCTOR_LOGIN_PASSWORD`: doctor credentials; default to `psskb`
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: administrator credentials; default to `psskb`
