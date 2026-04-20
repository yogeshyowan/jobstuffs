import { pgTable, text, serial, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  jobTitle: text("job_title").notNull(),
  location: text("location").notNull(),
  keywords: text("keywords").notNull().default(""),
  excludeKeywords: text("exclude_keywords").notNull().default(""),
  maxDaily: integer("max_daily").notNull().default(5),
  scheduleType: text("schedule_type").notNull().default("daily"),
  status: text("status").notNull().default("active"),
  resumeText: text("resume_text").notNull().default(""),
  totalApplied: integer("total_applied").notNull().default(0),
  appliedToday: integer("applied_today").notNull().default(0),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  alertEmail: text("alert_email").notNull().default(""),
  minMatchScore: integer("min_match_score").notNull().default(60),
  useAutofillProfile: boolean("use_autofill_profile").notNull().default(true),
  runTime: text("run_time").notNull().default("09:00"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const campaignRunsTable = pgTable("campaign_runs", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  ranAt: timestamp("ran_at", { withTimezone: true }).notNull().defaultNow(),
  jobsFound: integer("jobs_found").notNull().default(0),
  jobsApplied: integer("jobs_applied").notNull().default(0),
  jobsSkipped: integer("jobs_skipped").notNull().default(0),
  runStatus: text("run_status").notNull().default("completed"),
  appliedJobs: jsonb("applied_jobs").$type<Array<{ title: string; company: string; location: string; url: string; applicationId?: number }>>().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ id: true, createdAt: true, updatedAt: true, totalApplied: true, appliedToday: true, lastRunAt: true, nextRunAt: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;
export type CampaignRun = typeof campaignRunsTable.$inferSelect;
