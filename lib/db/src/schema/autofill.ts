import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";

export const autofillProfiles = pgTable("autofill_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  phone: text("phone").default(""),
  address: text("address").default(""),
  city: text("city").default(""),
  state: text("state").default(""),
  zipCode: text("zip_code").default(""),
  country: text("country").default("United States"),
  linkedinUrl: text("linkedin_url").default(""),
  githubUrl: text("github_url").default(""),
  portfolioUrl: text("portfolio_url").default(""),
  currentTitle: text("current_title").default(""),
  currentCompany: text("current_company").default(""),
  yearsExperience: text("years_experience").default(""),
  desiredSalary: text("desired_salary").default(""),
  noticePeriod: text("notice_period").default("2 weeks"),
  workAuthorization: text("work_authorization").default("US Citizen / Permanent Resident"),
  requireSponsorship: boolean("require_sponsorship").default(false),
  willingToRelocate: boolean("willing_to_relocate").default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const autofillQuestions = pgTable("autofill_questions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  company: text("company").default(""),
  category: text("category").default("custom"),
  timesUsed: integer("times_used").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type AutofillProfile = typeof autofillProfiles.$inferSelect;
export type AutofillQuestion = typeof autofillQuestions.$inferSelect;
