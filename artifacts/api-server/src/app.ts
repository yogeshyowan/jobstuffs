import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import cron from "node-cron";
import router from "./routes";
import { logger } from "./lib/logger";
import { db, campaignsTable } from "@workspace/db";
import { eq, and, lte } from "drizzle-orm";
import { executeCampaignRun } from "./routes/campaigns";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// ── Scheduler: check every 5 minutes for due campaigns ───────────────────────
cron.schedule("*/5 * * * *", async () => {
  try {
    const now = new Date();
    const dueCampaigns = await db.select({ id: campaignsTable.id, name: campaignsTable.name })
      .from(campaignsTable)
      .where(
        and(
          eq(campaignsTable.status, "active"),
          lte(campaignsTable.nextRunAt, now)
        )
      );

    if (dueCampaigns.length === 0) return;

    logger.info({ count: dueCampaigns.length }, "Scheduler: running due campaigns");

    for (const c of dueCampaigns) {
      try {
        const result = await executeCampaignRun(c.id);
        logger.info({ campaignId: c.id, name: c.name, applied: result.jobsApplied }, "Scheduler: campaign run complete");
      } catch (err) {
        logger.error({ campaignId: c.id, err }, "Scheduler: campaign run failed");
      }
    }
  } catch (err) {
    logger.error({ err }, "Scheduler: error checking due campaigns");
  }
});

export default app;
