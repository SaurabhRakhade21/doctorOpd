# MediOPD Care

A small OPD receptionist dashboard based on the supplied image. The browser UI is plain HTML, CSS and JavaScript, served by Node.js. A small Python FastAPI API reads and writes PostgreSQL data.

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

## What you need

- Node.js 18 or newer
- Python 3.10 or newer
- Docker Desktop (to run PostgreSQL simply)

## Start the app

Open a terminal in this project folder and start PostgreSQL:

```bash
docker compose up -d database
```

Prepare and start the Python API in a second terminal:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python init_db.py
python app.py
```

On Windows PowerShell, activate Python with `\.venv\Scripts\Activate.ps1` instead of `source .venv/bin/activate`.

Start the Node.js website in a third terminal, from the project folder:

```bash
npm install
npm start
```

Open **http://localhost:3000** in your browser.

The local demo login is username `psskb`, password `psskb`. Set `LOGIN_USERNAME` and `LOGIN_PASSWORD` in your environment to use different values. Sessions expire after 30 minutes without activity.

## Deploy a public demo

For the free, read-only demo setup, follow [DEPLOYMENT.md](DEPLOYMENT.md). It creates a separate database containing only the sample data and blocks changes from public users.

To use the new screens with a database you already created, run `python init_db.py` once more from the `backend` folder. It adds the extra doctor, patient, appointment and follow-up columns while keeping saved records. It also adds sample history for Sarah Connor so you can see the EHR tabs filled in.

Keep both the Python API and Node website terminals open while you use the app. PostgreSQL keeps its data in a Docker volume, so it stays there after the database container stops.

## If something goes wrong

- **“Python backend is not running”**: make sure `python app.py` is still running in the FastAPI backend terminal.
- **Database connection error**: check that `docker compose up -d database` completed and that `backend/.env` contains the example `DATABASE_URL`. If PostgreSQL reports `password authentication failed`, the database volume may have been initialized with a different password; changing `POSTGRES_PASSWORD` in `docker-compose.yml` does not update an existing volume. To update the existing demo database role without deleting its data, run this from the project folder:

  ```bash
  docker compose exec -u postgres database psql -d postgres -c "ALTER ROLE mediopd_user WITH PASSWORD 'mediopd_password';"
  ```

  Then run `python init_db.py` again from `backend/`. This resets the role password to the value configured in `docker-compose.yml` and the example `DATABASE_URL`.
- **“Address already in use”**: another program is using that port. Stop that program or change the port in `server.js` / `backend/app.py`.
- To recreate the database from scratch, run `docker compose down -v` and then follow the start steps again. This permanently deletes this demo database's saved data.

## Project map

```text
frontend/                 HTML, CSS and browser JavaScript
  index.html              Main page structure
  styles.css              Colors, layout and mobile styles
  app.js                  Browser entry point
  dashboard.js            Shared state, navigation and module setup
  modules/
    dashboard-page.js     Dashboard and OPD queue
    patient-registration.js
    appointment-booking.js
    patient-history.js    Patient records and EHR
    follow-ups.js         Follow-up scheduling and reminders
backend/
  app.py                  FastAPI routes
  database.py             PostgreSQL connection helper class
  repository.py           SQL queries grouped in a class
  schema.sql              Tables and beginner demo data
  init_db.py              Runs schema.sql one time (or again safely)
server.js                 Node website server and API forwarder
docker-compose.yml        PostgreSQL database service
```

## Beginner-friendly code notes

- Start by reading `frontend/index.html`, then `frontend/app.js` and `frontend/dashboard.js`.
- `Dashboard` owns shared page state; each file in `frontend/modules/` contains the behavior for a page or workflow.
- `Database` and `ClinicRepository` are Python classes. The repository class groups database queries together.
- The browser talks to Node at port `3000`. Node forwards `/api/...` requests to FastAPI at port `5000`.
- PostgreSQL is on port `5432`.
