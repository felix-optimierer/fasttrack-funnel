import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerTestoptimiererRoutes } from "../testoptimierer/tracking";
import { runSignificanceCheck } from "../testoptimierer/heartbeat-check";
import { weeklyReportHandler } from "../weekly-report";
import { syncAdCostsHandler } from "../ad-costs-sync";
import { sdk } from "./sdk";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { registerGrowthRoutes } from "../wachstumsplan/routes";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerTestoptimiererRoutes(app);
  registerGrowthRoutes(app);

  // ─── Heartbeat: Testoptimierer significance check (every 3 hours) ─────────────
  app.post("/api/scheduled/testoptimierer-check", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (!(user as any).isCron) {
        res.status(403).json({ error: "cron-only" });
        return;
      }
      const result = await runSignificanceCheck();
      res.json({ ok: true, ...result });
    } catch (error: any) {
      console.error("[Testoptimierer Heartbeat] Error:", error);
      res.status(500).json({
        error: error.message ?? "Unknown error",
        stack: error.stack,
        context: { url: req.url, taskUid: (error as any)?.taskUid },
        timestamp: new Date().toISOString(),
      });
    }
  });

  // ─── Heartbeat: Weekly Funnel KPI Report (every Monday 7:00 CET) ─────────────
  app.post("/api/scheduled/weekly-report", weeklyReportHandler);

  // ─── Heartbeat: Ad Costs Sync (AGENT cron every 6h + daily 00:30) ─────────────
  app.post("/api/scheduled/sync-ad-costs", syncAdCostsHandler);

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
