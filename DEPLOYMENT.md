# Public demo deployment (free)

This guide deploys MediOPD Care as a **read-only demo with the example records from `backend/schema.sql`**. It must use a new, separate demo database. Do not copy your clinic database or enter real patient information.

## Services used

- Render runs the Node.js website and Python API together in one Docker web service.
- Neon provides the PostgreSQL database.

## Before you start

1. Create a free account at [GitHub](https://github.com/) and a private repository for this project.
2. Create a free account at [Render](https://render.com/).
3. Create a free PostgreSQL project at [Neon](https://neon.com/). Use a new project just for this public demo.
4. In Neon, copy the **pooled** connection string for the demo database. Keep it private.
5. The demo login is username `psskb`, password `psskb`.

The free plans have usage limits. Render puts inactive free web services to sleep and free Render Postgres databases expire after 30 days; this setup uses Neon for PostgreSQL instead. Neon Free has usage limits too, including compute hours and storage. Read the current plan details before relying on the demo long term.

## Push the project to GitHub

Open a terminal in the project folder and run:

```bash
git init
git add .
git commit -m "Prepare MediOPD Care demo deployment"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with the repository URL shown by GitHub. `.gitignore` keeps `backend/.env` and passwords out of GitHub. Do not add the Neon connection string to any project file.

## Deploy with the Render Blueprint

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository you created.
3. Render finds `render.yaml`. When it asks for `DATABASE_URL`, paste the Neon connection string. When it asks for `LOGIN_PASSWORD`, enter `psskb`.
4. Start the deployment and wait for it to finish.
5. Open the `medicore-public-demo` service and click its `onrender.com` URL.

On startup, the app creates its tables and adds only the sample rows from `backend/schema.sql`. The public UI hides save controls, Node rejects write requests, and the Python API also rejects write requests. Read-only search and browsing use the sample records.

Sign in using `psskb` for both username and password. A session ends after 30 minutes without page activity. The password is supplied to Render as an environment secret instead of being stored in `render.yaml`.

## Demo behavior

- Free Render services can take about a minute to wake up after they have been idle.
- The demo database is separate from any local or clinic database.
- Do not store real patient records here. The shared demo login is a basic access gate, not individual staff accounts or production security. Keep the app read-only and use sample records only.
- To change the public demo to a writable clinic app, do not just switch off `DEMO_READ_ONLY`. First add authentication, authorization, audit logging, backups, and a hosting/database plan approved for your clinic's requirements.

## If deployment fails

- If the log says `DATABASE_URL is missing`, add it in Render under **Environment**. Paste the complete Neon connection string.
- If the database connection fails, check that the string has the username, password, host, database name, and SSL settings provided by Neon.
- If the Render service shows an unhealthy check, open its logs and look for the first Python or database error. The health check is `/api/health`.
