import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  searchStoresServer,
  processUserRequestServer,
  reconcileListPricesServer,
  generateStoreCatalogServer,
} from "./server/gemini.ts";
import type { ShoppingListSummary } from "./types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const getCliPort = (): number | undefined => {
  const idx = process.argv.indexOf("--port");
  if (idx !== -1 && process.argv[idx + 1]) {
    const parsed = Number(process.argv[idx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
};

const PORT = getCliPort() || Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const getErrorStatusAndMessage = (err: unknown): { status: number; message: string } => {
  if (err && typeof err === "object") {
    const record = err as { status?: unknown; message?: unknown };
    let message =
      typeof record.message === "string" && record.message.trim()
        ? record.message.trim()
        : "An unexpected server error occurred.";
    let status =
      typeof record.status === "number" && record.status >= 400 && record.status < 600
        ? record.status
        : 500;

    if (message.startsWith("{")) {
      try {
        const parsed = JSON.parse(message) as {
          error?: {
            code?: number;
            message?: string;
            status?: string;
            details?: Array<{ reason?: string }>;
          };
        };
        const reason = parsed?.error?.details?.find((d) => d.reason)?.reason;
        if (reason === "API_KEY_INVALID" || parsed?.error?.status === "PERMISSION_DENIED") {
          message =
            "Gemini API key is invalid or not authorized. Please check or select your GEMINI_API_KEY in Settings > Secrets.";
        } else if (parsed?.error?.message) {
          message = parsed.error.message;
        }
        if (
          typeof parsed?.error?.code === "number" &&
          parsed.error.code >= 400 &&
          parsed.error.code < 600
        ) {
          status = parsed.error.code;
        }
      } catch {
        // Keep original message if not valid JSON
      }
    }

    return { status, message };
  }
  return { status: 500, message: "An unexpected server error occurred." };
};

const isValidSummary = (value: unknown): value is ShoppingListSummary => {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.store === "object" &&
    s.store !== null &&
    Array.isArray(s.items) &&
    typeof s.budget === "number"
  );
};

async function startServer() {
  const app = express();

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: "5mb" }));

  app.post("/api/stores/search", async (req: Request, res: Response) => {
    try {
      const { query, userLocation } = req.body ?? {};
      if (typeof query !== "string" || query.trim().length === 0 || query.length > 200) {
        res.status(400).json({ error: "A valid store search query (1-200 characters) is required." });
        return;
      }

      let validLocation: { lat: number; lng: number } | undefined;
      if (userLocation !== undefined && userLocation !== null) {
        if (
          typeof userLocation === "object" &&
          typeof userLocation.lat === "number" &&
          typeof userLocation.lng === "number" &&
          Number.isFinite(userLocation.lat) &&
          Number.isFinite(userLocation.lng)
        ) {
          validLocation = { lat: userLocation.lat, lng: userLocation.lng };
        } else {
          res.status(400).json({ error: "Invalid userLocation coordinates." });
          return;
        }
      }

      const suggestions = await searchStoresServer(query.trim(), validLocation);
      res.json({ suggestions });
    } catch (err) {
      console.error("Error in /api/stores/search:", err);
      const { status, message } = getErrorStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/shopping-list/process", async (req: Request, res: Response) => {
    try {
      const { currentSummary, userPrompt } = req.body ?? {};
      if (!isValidSummary(currentSummary)) {
        res.status(400).json({ error: "Invalid shopping list summary payload." });
        return;
      }
      if (
        typeof userPrompt !== "string" ||
        userPrompt.trim().length === 0 ||
        userPrompt.length > 4000
      ) {
        res.status(400).json({ error: "A valid prompt string is required." });
        return;
      }

      const summary = await processUserRequestServer(currentSummary, userPrompt);
      res.json({ summary });
    } catch (err) {
      console.error("Error in /api/shopping-list/process:", err);
      const { status, message } = getErrorStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/shopping-list/reconcile", async (req: Request, res: Response) => {
    try {
      const { currentSummary } = req.body ?? {};
      if (!isValidSummary(currentSummary) || !currentSummary.store?.name) {
        res.status(400).json({ error: "Invalid shopping list summary for reconciliation." });
        return;
      }

      const result = await reconcileListPricesServer(currentSummary);
      res.json({ result });
    } catch (err) {
      console.error("Error in /api/shopping-list/reconcile:", err);
      const { status, message } = getErrorStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/stores/catalog", async (req: Request, res: Response) => {
    try {
      const { storeName, location, category } = req.body ?? {};
      if (typeof storeName !== "string" || storeName.trim().length === 0 || storeName.length > 200) {
        res.status(400).json({ error: "A valid storeName is required." });
        return;
      }
      if (typeof location !== "string" || location.trim().length === 0 || location.length > 300) {
        res.status(400).json({ error: "A valid location is required." });
        return;
      }
      if (category !== undefined && (typeof category !== "string" || category.length > 100)) {
        res.status(400).json({ error: "Invalid category parameter." });
        return;
      }

      const cache = await generateStoreCatalogServer(
        storeName.trim(),
        location.trim(),
        category?.trim()
      );
      res.json({ cache });
    } catch (err) {
      console.error("Error in /api/stores/catalog:", err);
      const { status, message } = getErrorStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === "GET" && !req.path.startsWith("/api")) {
        res.sendFile(path.join(distDir, "index.html"));
        return;
      }
      next();
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ShopMate server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
