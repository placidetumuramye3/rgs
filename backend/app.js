import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./routes/auth.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import schoolSettingsRoutes from "./routes/school-settings.routes.js";
import usersRoutes from "./routes/users.routes.js";
import teacherRoutes from "./routes/teacher.routes.js";
import resultsRoutes from "./routes/results.routes.js";
import schoolModulesRoutes from "./routes/school-modules.routes.js";

export const app = express();

const localDevelopmentOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : [
        "http://localhost:5173",
        "http://localhost:8080",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8080",
      ];
const allowedOrigins = new Set([
  ...localDevelopmentOrigins,
  ...(process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]);
const isLocalDevelopmentOrigin = (origin) =>
  process.env.NODE_ENV !== "production" &&
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header include local tools such as curl/Postman.
      if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin is not allowed by CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "school-management-api" });
});
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/school-settings", schoolSettingsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/results", resultsRoutes);
app.use("/api/school", schoolModulesRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: "API route not found." });
});

app.use((error, _req, res, _next) => {
  // Do not expose database errors, stack traces, or secrets to API clients.
  console.error("[API error]", error.message);
  if (error.message === "Origin is not allowed by CORS.") {
    return res.status(403).json({ message: "This origin is not allowed." });
  }
  return res.status(500).json({ message: "An unexpected server error occurred." });
});
