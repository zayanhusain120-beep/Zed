import { pgTable, text, integer, serial, json, timestamp } from "drizzle-orm/pg-core";

export const screeningQuestionsTable = pgTable("screening_questions", {
  id: serial("id").primaryKey(),
  order: integer("order").notNull().default(0),
  text: text("text").notNull(),
  type: text("type").notNull().default("single"), // "single" | "multi"
  image: text("image"), // object storage path e.g. "skill-1"
  options: json("options").$type<string[]>().notNull().default([]),
  correctAnswer: json("correct_answer").$type<string | string[] | null>(), // null = not scored
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appSettingsTable = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: json("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ScreeningQuestion = typeof screeningQuestionsTable.$inferSelect;
export type AppSetting = typeof appSettingsTable.$inferSelect;
