import { pgTable, serial, integer, text, timestamp, json } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects";

export type SubmissionFile = { url: string; name: string };

export const submissionsTable = pgTable("submissions", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  notes: text("notes"),
  files: json("files").$type<SubmissionFile[]>().notNull().default([]),
  // pending_review | revisions_requested | approved
  status: text("status").notNull().default("pending_review"),
  // IDs of revision requests this submission addresses
  addressedRevisionIds: json("addressed_revision_ids").$type<number[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const revisionRequestsTable = pgTable("revision_requests", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  submissionId: integer("submission_id")
    .notNull()
    .references(() => submissionsTable.id, { onDelete: "cascade" }),
  // Global sequential number per project (R1, R2, …)
  revisionNumber: integer("revision_number").notNull(),
  title: text("title").notNull(),
  requestedChanges: text("requested_changes").notNull(),
  // low | normal | urgent
  priority: text("priority").notNull().default("normal"),
  dueDate: text("due_date"),
  // requested | in_progress | addressed
  status: text("status").notNull().default("requested"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Submission = typeof submissionsTable.$inferSelect;
export type RevisionRequest = typeof revisionRequestsTable.$inferSelect;
