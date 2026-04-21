import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const blogsTable = pgTable("blogs", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  content: text("content").notNull().default(""),
  author: text("author").notNull().default("JobstuffsAI Team"),
  category: text("category").notNull().default("Career Tips"),
  tags: text("tags").notNull().default(""),
  imageUrl: text("image_url").notNull().default(""),
  color: text("color").notNull().default("bg-indigo-500"),
  featured: boolean("featured").notNull().default(false),
  published: boolean("published").notNull().default(true),
  readTime: text("read_time").notNull().default("5 min read"),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBlogSchema = createInsertSchema(blogsTable).omit({ id: true, createdAt: true });
export type InsertBlog = z.infer<typeof insertBlogSchema>;
export type Blog = typeof blogsTable.$inferSelect;
