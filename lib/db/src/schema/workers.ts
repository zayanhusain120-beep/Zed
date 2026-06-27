import { pgTable, text, timestamp, boolean, json, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const workersTable = pgTable("workers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  paymentMethod: text("payment_method").notNull().default("paypal"),
  paymentHandle: text("payment_handle").notNull().default(""),
  source: text("source").notNull().default("other"),
  accessCode: text("access_code"),
  suspended: boolean("suspended").notNull().default(false),
  screeningAnswers: json("screening_answers"),
  screeningScore: numeric("screening_score"), // 0-100, null if not scored
  sampleMode: boolean("sample_mode").notNull().default(true), // true until graduated
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertWorkerSchema = createInsertSchema(workersTable).omit({ createdAt: true });
export type InsertWorker = z.infer<typeof insertWorkerSchema>;
export type Worker = typeof workersTable.$inferSelect;
