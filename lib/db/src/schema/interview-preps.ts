import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const interviewPrepsTable = pgTable("interview_preps", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id"),
  type: text("type").notNull().default("general"),
  question: text("question").notNull(),
  answer: text("answer").notNull().default(""),
  difficulty: text("difficulty").notNull().default("medium"),
  category: text("category").notNull().default(""),
  notes: text("notes").notNull().default(""),
  practiced: boolean("practiced").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertInterviewPrepSchema = createInsertSchema(interviewPrepsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInterviewPrep = z.infer<typeof insertInterviewPrepSchema>;
export type InterviewPrep = typeof interviewPrepsTable.$inferSelect;
