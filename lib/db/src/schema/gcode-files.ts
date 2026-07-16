import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

// One row per SKU. A row can exist purely to hold an assignee before any
// gcode file has been produced — `status` is the source of truth, not
// row presence. Assignment is conceptually per-product (the same person does
// every variant), so callers always write the same assignee to every SKU
// belonging to a product — there's no separate per-product table for it.
export const gcodeFilesTable = pgTable("gcode_files", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  productName: text("product_name").notNull(),
  variantName: text("variant_name").notNull(),
  // needs_gcode | ready_to_test | needs_revision | verified — freely settable
  // in either direction via the status dropdown, independent of driveLink.
  status: text("status").notNull().default("needs_gcode"),
  driveLink: text("drive_link"),
  fileName: text("file_name"), // set when we only know the gcode filename, not a live Drive link
  currentVersion: integer("current_version").notNull().default(0),
  revisionPurpose: text("revision_purpose"), // optional note, relevant while status = needs_revision
  assignedWorkerId: text("assigned_worker_id"), // soft ref to workers.id, like projects.claimed_by
  assignedWorkerName: text("assigned_worker_name"),
  assignedExternalName: text("assigned_external_name"), // 3rd-party assignee, mutually exclusive with worker fields
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const gcodeRevisionsTable = pgTable("gcode_revisions", {
  id: serial("id").primaryKey(),
  gcodeFileId: integer("gcode_file_id")
    .notNull()
    .references(() => gcodeFilesTable.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  driveLink: text("drive_link"),
  fileName: text("file_name"),
  purpose: text("purpose").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type GcodeFile = typeof gcodeFilesTable.$inferSelect;
export type GcodeRevision = typeof gcodeRevisionsTable.$inferSelect;
