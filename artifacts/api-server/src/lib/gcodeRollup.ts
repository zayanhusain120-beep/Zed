import { db, gcodeFilesTable } from "@workspace/db";
import { fetchSheetVariants } from "./sheetsFeed";

export type ProductGcodeRollup = {
  productName: string;
  variantCount: number;
  needsGcodeCount: number;
  readyToTestCount: number;
  needsRevisionCount: number;
  verifiedCount: number;
};

// One rollup entry per product, derived from the gcode status of every SKU
// belonging to it. A SKU with no gcode_files row is treated as "needs_gcode".
// Any product with needsGcodeCount > 0 automatically needs project
// configuration — see admin/projects-board in routes/sheets.ts.
export async function getProductGcodeRollup(): Promise<Map<string, ProductGcodeRollup>> {
  const [variants, files] = await Promise.all([
    fetchSheetVariants(),
    db.select().from(gcodeFilesTable),
  ]);
  const statusBySku = new Map(files.map((f) => [f.sku, f.status]));

  const rollup = new Map<string, ProductGcodeRollup>();
  for (const v of variants) {
    if (!v.sku || !v.product_name) continue;
    const status = statusBySku.get(v.sku) ?? "needs_gcode";
    const entry = rollup.get(v.product_name) ?? {
      productName: v.product_name,
      variantCount: 0,
      needsGcodeCount: 0,
      readyToTestCount: 0,
      needsRevisionCount: 0,
      verifiedCount: 0,
    };
    entry.variantCount += 1;
    if (status === "verified") entry.verifiedCount += 1;
    else if (status === "needs_revision") entry.needsRevisionCount += 1;
    else if (status === "ready_to_test") entry.readyToTestCount += 1;
    else entry.needsGcodeCount += 1;
    rollup.set(v.product_name, entry);
  }
  return rollup;
}
