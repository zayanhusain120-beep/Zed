// Shared Google Sheets feed fetching — used by both routes/sheets.ts (product
// catalog) and lib/gcodeRollup.ts (file management). Lives here, separate from
// routes/sheets.ts, so the two can both depend on it without a circular import.

let rawCache: { data: any[]; ts: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// The sheet has one row per variant (product_name repeats, variant_name is
// singular per row). Collapse each product's rows into a single entry with a
// comma-separated `variants` string, matching the shape the rest of the app
// (parseVT, admin dashboard cards, etc.) already expects.
function groupVariantRows(rows: any[]): any[] {
  const order: string[] = [];
  const groups = new Map<string, any[]>();
  for (const row of rows) {
    const key = row.product_name;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(row);
  }

  return order.map((productName) => {
    const variantRows = groups.get(productName)!;
    const first = variantRows[0];
    if (first.variants !== undefined) return first; // already in the old, pre-grouped shape

    const variantNames = variantRows.map((r) => r.variant_name).filter(Boolean);
    return { ...first, variants: variantNames.join(", ") };
  });
}

// Guard against duplicate rows in the source sheet (same SKU listed twice) —
// keep the first occurrence so downstream grouping/matching stays correct.
function dedupeBySku(rows: any[]): any[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (!row.sku) return true;
    if (seen.has(row.sku)) return false;
    seen.add(row.sku);
    return true;
  });
}

async function fetchRawRows(): Promise<any[]> {
  const now = Date.now();
  if (rawCache && now - rawCache.ts < CACHE_TTL) return rawCache.data;

  const url = process.env["SHEETS_ENDPOINT"];
  if (!url) throw new Error("SHEETS_ENDPOINT environment variable is not set");

  const res = await fetch(`${url}?sheet=FilesM`);
  if (!res.ok) throw new Error(`Sheets fetch failed: ${res.status}`);
  const json = await res.json() as { data: any[] };
  const deduped = dedupeBySku(json.data);
  rawCache = { data: deduped, ts: now };
  return deduped;
}

// Product catalog, grouped: one entry per product with a `variants` string.
export async function fetchSheetProducts(): Promise<any[]> {
  return groupVariantRows(await fetchRawRows());
}

// Ungrouped rows (one per variant/SKU) — used by file-management to know
// every SKU that exists, independent of the product-level grouping above.
export async function fetchSheetVariants(): Promise<any[]> {
  return fetchRawRows();
}

export function invalidateSheetsCache(): void {
  rawCache = null;
}

let demandCache: { data: Map<string, number>; ts: number } | null = null;

// SKU -> committed/demand count, from the sheet's "Demand" tab. Missing SKUs
// simply have no entry (treated as 0 demand by callers).
export async function fetchDemandBySku(): Promise<Map<string, number>> {
  const now = Date.now();
  if (demandCache && now - demandCache.ts < CACHE_TTL) return demandCache.data;

  const url = process.env["SHEETS_ENDPOINT"];
  if (!url) throw new Error("SHEETS_ENDPOINT environment variable is not set");

  const res = await fetch(`${url}?sheet=Demand`);
  if (!res.ok) throw new Error(`Demand sheet fetch failed: ${res.status}`);
  const json = await res.json() as { data: any[] };

  const map = new Map<string, number>();
  for (const row of json.data) {
    if (!row.sku) continue;
    const committed = Number(row.Committed ?? row.committed ?? 0);
    map.set(row.sku, Number.isFinite(committed) ? committed : 0);
  }

  demandCache = { data: map, ts: now };
  return map;
}
