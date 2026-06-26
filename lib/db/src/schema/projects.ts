import { pgTable, text, serial, timestamp, numeric, date, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type Milestone = { title: string; dueDate: string };

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  instructions: text("instructions"),
  sizeRequirements: text("size_requirements"),
  resources: text("resources"),
  deliverables: text("deliverables"),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  deadline: date("deadline", { mode: "string" }).notNull(),
  status: text("status").notNull().default("available"),
  coverImage: text("cover_image"),
  referenceImages: text("reference_images").array().notNull().default([]),
  milestones: json("milestones").$type<Milestone[]>().notNull().default([]),
  claimedBy: text("claimed_by"),
  claimedByName: text("claimed_by_name"),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProjectSchema = createInsertSchema(projectsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;
