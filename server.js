const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const PYTHON_API_URL = process.env.PYTHON_API_URL || "http://127.0.0.1:5000";
const DEMO_READ_ONLY = process.env.DEMO_READ_ONLY === "true";

app.use(express.json());
app.use(express.static(path.join(__dirname, "frontend")));

app.get("/app-config", (request, response) => {
  response.json({ readOnlyDemo: DEMO_READ_ONLY });
});

// Send browser API requests to the Python backend.
app.use("/api", async (request, response) => {
  if (DEMO_READ_ONLY && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return response.status(403).json({
      error: "This public demo is read-only. Changes were not saved. Please do not enter real patient information.",
    });
  }

  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}${request.originalUrl}`, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: ["GET", "HEAD"].includes(request.method)
        ? undefined
        : JSON.stringify(request.body || {}),
    });

    const responseText = await apiResponse.text();
    response.status(apiResponse.status);
    response.type(apiResponse.headers.get("content-type") || "application/json");
    response.send(responseText);
  } catch (error) {
    console.error("Could not reach the Python API:", error.message);
    response.status(502).json({
      error: "The Python backend is not running. Start it using the README steps.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`MediOPD Care is running at http://localhost:${PORT}`);
});
