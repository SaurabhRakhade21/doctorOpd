# MediOPD Care

MediOPD Care is a browser-based OPD receptionist dashboard built with plain HTML, CSS and JavaScript. A Node.js/Express server provides login sessions and serves the frontend.

The Python backend folder has been removed. `/api/*` requests are now forwarded to the URL configured in `PYTHON_API_URL`, so API-backed screens require a separately hosted API.

## What is included

- Today's OPD queue and summary cards
- Patient lookup by phone, registration, and appointment booking
- Patient age and gender details
- Doctor availability with department/date filters and selectable time slots
- Patient history with visit, prescription, lab report and follow-up tabs
- Follow-up scheduling and saved reminder preferences
- Appointment confirmation with a printable OPD ticket
- Sample doctors, patients and appointments

Follow-up SMS, email reminders and receipt emails are visual demo actions only. No messages or payments are sent or collected.

## Requirements

- Node.js 18 or newer
- Docker Desktop (for container use)
- An external API if you want the `/api/*` data screens to work

## Run locally

From the project folder:

```bash
npm install
npm start
```

Open <http://localhost:3000>.

The default receptionist login is `psskb` / `psskb`. Set these environment variables to change it:

```bash
LOGIN_USERNAME=reception-user LOGIN_PASSWORD=strong-password npm start
```

Optional API proxy setting:

```bash
PYTHON_API_URL=https://your-api.example.com npm start
```

The doctor and administrator sign-in pages are available at `/doctor/login` and `/admin/login`. Configure `DOCTOR_LOGIN_USERNAME` / `DOCTOR_LOGIN_PASSWORD` and `ADMIN_LOGIN_USERNAME` / `ADMIN_LOGIN_PASSWORD` to enable those accounts. Doctor access is read-only. Administrator sign-in supports Remember Me. Sessions are stored in server memory and end when the Node process restarts.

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
PYTHON_API_URL=https://your-api.example.com docker compose up --build -d
```

Or create a `.env` file:

```text
PYTHON_API_URL=https://your-api.example.com
LOGIN_USERNAME=psskb
LOGIN_PASSWORD=your-password
```

To run the Docker image directly:

```bash
docker build -t medicore .
docker run --rm -p 3000:3000 -e PYTHON_API_URL=https://your-api.example.com medicore
```

## API behavior

The Node server forwards browser requests beginning with `/api/` to `PYTHON_API_URL`. If no API is configured, the app UI may load but API-backed pages show an unavailable-backend response.

- Default API URL: `http://127.0.0.1:5000`
- Health endpoint: `/api/health`
- Write requests may be disabled with `DEMO_READ_ONLY=true`

## Deploy a public demo

The included `Dockerfile`, `start.sh`, and `render.yaml` deploy the Node website only. Configure `PYTHON_API_URL` in the hosting platform if an external API is used. Set `DEMO_READ_ONLY=true` for a read-only demo and keep the login credentials in environment secrets.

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
- Node forwards `/api/*` requests to the external service configured by `PYTHON_API_URL`.

## Runtime environments

The server supports three environment profiles:

- `local`: `http://localhost:3000`, API at `http://127.0.0.1:5000`, writes enabled
- `dev`: public URL `https://medicore-public-demo.onrender.com`, read-only demo
- `pod`: container/pod profile using the Render public URL, read-only demo

Profile settings are in `config/environments.json`. Launch a profile with:

```bash
npm run start:local
npm run start:dev
npm run start:pod
```

Use watch mode with `npm run dev:local` or `npm run dev:dev`. Explicit `PYTHON_API_URL`, `DEMO_READ_ONLY`, `PORT`, and login variables override profile defaults.

The Render blueprint runs as `dev`. Set `APP_ENV=pod` for a container/pod deployment that should identify itself as the pod profile.