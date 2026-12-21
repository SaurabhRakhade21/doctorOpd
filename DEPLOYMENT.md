# Public demo deployment

This deployment guide is for the Node.js frontend and login gateway remaining after the Python backend folder was removed.

## Services

- Render runs the Dockerized Node.js web service.
- `PYTHON_API_URL` may point to a separate API service if one is available.
- The repository no longer includes a local PostgreSQL initialization process.

## Before you start

1. Create a GitHub repository and push this project.
2. Create a Render account.
3. Decide whether to use an external API. The UI still loads without one, but API-backed data pages require a reachable `/api/*` service.

## Deploy with the Render Blueprint

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository.
3. Render finds `render.yaml` and builds with `Dockerfile`.
4. The Blueprint defaults all three roles to `psskb` / `psskb`. Before making the service public, replace each role's username and password with unique environment secrets.
5. If you have an external API, set `PYTHON_API_URL` to its public base URL.
6. Open the deployed `onrender.com` URL and use the credentials configured for the selected role. With the unchanged demo defaults, all three roles use `psskb` / `psskb`.

The Render Blueprint enables writes for receptionist and administrator accounts so patient registration and appointment booking work. Doctor access remains read-only. Set `DEMO_READ_ONLY=true` to disable write actions for all roles; write requests are sent to the configured external API.

## Environment variables

- `PORT`: Render sets this automatically.
- `PYTHON_API_URL`: external API base URL; defaults to `https://mediopdserver.onrender.com`.
- `DEMO_READ_ONLY`: set to `true` for a read-only demo.
- `LOGIN_USERNAME` and `LOGIN_PASSWORD`: receptionist credentials; default to `psskb` / `psskb`.
- `DOCTOR_LOGIN_USERNAME` and `DOCTOR_LOGIN_PASSWORD`: doctor credentials; default to `psskb` / `psskb`.
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: administrator credentials; default to `psskb` / `psskb`.

## Sessions and security

Sessions are stored in Node process memory. Restarting the service signs everyone out. `psskb` / `psskb` is a public shared demo credential; replace it with unique secrets before public deployment. Do not enter real patient information. The included login protection is suitable only for a demo, not a production healthcare deployment.

## If deployment fails

- If the service cannot start, check Render logs for Node.js startup errors.
- If API-backed screens fail, set `PYTHON_API_URL` and verify `<API_URL>/api/health`.
- If the health check fails, confirm that port 3000 is exposed and the `/login` route is reachable.
