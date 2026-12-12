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
4. When prompted, enter the login password as an environment secret.
5. If you have an external API, set `PYTHON_API_URL` to its public base URL.
6. Open the deployed `onrender.com` URL and sign in with `psskb` and the configured password.

The default demo mode is read-only. Node rejects write requests when `DEMO_READ_ONLY=true`.

## Environment variables

- `PORT`: Render sets this automatically.
- `PYTHON_API_URL`: external API base URL; defaults to `https://medicore-public-demo.onrender.com`.
- `DEMO_READ_ONLY`: set to `true` for a read-only demo.
- `LOGIN_USERNAME` and `LOGIN_PASSWORD`: receptionist credentials.
- `DOCTOR_LOGIN_USERNAME` and `DOCTOR_LOGIN_PASSWORD`: optional doctor credentials.
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: optional administrator credentials.

## Sessions and security

Sessions are stored in Node process memory. Restarting the service signs everyone out. Keep credentials in hosting secrets and do not enter real patient information. The included login protection is suitable only for a demo, not a production healthcare deployment.

## If deployment fails

- If the service cannot start, check Render logs for Node.js startup errors.
- If API-backed screens fail, set `PYTHON_API_URL` and verify `<API_URL>/api/health`.
- If the health check fails, confirm that port 3000 is exposed and the `/login` route is reachable.
