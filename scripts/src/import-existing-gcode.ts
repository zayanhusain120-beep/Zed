// One-off import of gcode files that were already produced before File
// Management existed. Idempotent — safe to re-run; skips any SKU that
// already has a real file on record (won't clobber later manual edits).
//
// Two products from the source list were intentionally left out because
// their SKUs didn't map cleanly onto the sheet and needed a human call:
//   - "Griffith Observatory": the sheet has THREE SKUs under this product
//     (LA-GRI-6, LA-GRI-8, LA-GRIFF) but the source list gave one combined
//     placeholder ("LA-GRIFFITH") with 3 files — unclear which file(s) go
//     with which SKU.
//   - "Twin Towers": the sheet has a single SKU (NYC-TwinTwr) but the source
//     list implied two (NYC-TT-F / NYC-TT-M). Resolved here by attaching
//     both files to the one real SKU — flagged in case that's wrong.
//
// A handful of other entries had typo'd SKUs or a mislabeled size in the
// filename (e.g. "ES-20x2...gcode" for a product that only has a -18 variant,
// not -20) — those were matched against the real sheet SKU list and corrected
// below; the filename text itself was left untouched.

import { eq } from "drizzle-orm";
import { db, gcodeFilesTable, gcodeRevisionsTable } from "@workspace/db";

const ENTRIES: { sku: string; productName: string; variantName: string; fileNames: string[] }[] = [
  { sku: "CHI-BOT-10", productName: "Board of Trade Building", variantName: "10 Inches", fileNames: ["BOT-10x3.gcode"] },
  { sku: "CHI-BOT-12", productName: "Board of Trade Building", variantName: "12 Inches", fileNames: ["BOT-12x2.gcode"] },

  { sku: "LA-CapRec-10", productName: "Capitol Records Building Lamp", variantName: "10 Inches", fileNames: ["Caprec10x3-U2.gcode"] },

  { sku: "BOS-CH-12", productName: "Boston's Custom House Tower", variantName: "12 Inches", fileNames: ["CHT-12x6.gcode"] },
  { sku: "BOS-CH-14", productName: "Boston's Custom House Tower", variantName: "14 Inches", fileNames: ["CHT-14x4.gcode"] },

  { sku: "SF-COIT-12", productName: "Coit Tower Lamp", variantName: "12 Inches", fileNames: ["Coit-12x3-u.gcode"] },
  { sku: "SF-COIT-14", productName: "Coit Tower Lamp", variantName: "14 Inches", fileNames: ["Coit-14x2.gcode"] },

  { sku: "PHL-COM-14", productName: "Comcast Technology Center Lamp", variantName: "14 Inches", fileNames: ["Comcast-14x4.gcode"] },
  { sku: "PHL-COM-16", productName: "Comcast Technology Center Lamp", variantName: "16 Inches", fileNames: ["Comcast-16x3.gcode"] },

  { sku: "NYC-CRB-16", productName: "Chrysler Building Lamp", variantName: "16 Inches", fileNames: ["CRBn-16x4.gcode"] },

  { sku: "DAL-BOA-12", productName: "Dallas Bank of America Plaza Lamp", variantName: "12 Inches", fileNames: ["dallasBOA-12x3.gcode"] },
  { sku: "DAL-BOA-14", productName: "Dallas Bank of America Plaza Lamp", variantName: "14 Inches", fileNames: ["dallasBOA-14x1.gcode", "dallasBOA-14x2.gcode"] },

  { sku: "DAL-RT-12", productName: "Reunion Tower Lamp", variantName: "12 Inches", fileNames: ["RT-12x4.gcode"] },
  { sku: "DAL-RT-15", productName: "Reunion Tower Lamp", variantName: "15 Inches", fileNames: ["RT-15x2.gcode"] },

  { sku: "DAL-REN-14", productName: "Renaissance Tower Lamp", variantName: "14 Inches", fileNames: ["dallasREN-14x2.gcode"] },
  { sku: "DAL-REN-16", productName: "Renaissance Tower Lamp", variantName: "16 Inches", fileNames: ["dallasREN-16x1.gcode", "dallasREN-16x2.gcode"] },

  { sku: "INT-EIFF", productName: "Eiffel Tower Lamp", variantName: "Standard", fileNames: ["EF-U.gcode"] },

  { sku: "NYC-ESB-16", productName: "Empire State Building Lamp", variantName: "16 Inches", fileNames: ["ES-16x3-(x)2.gcode"] },
  { sku: "NYC-ESB-18", productName: "Empire State Building Lamp", variantName: "18 Inches", fileNames: ["ES-20x2-(x)2.gcode"] },

  { sku: "NYC-ESB2-16", productName: "Empire State Building Lamp V2", variantName: "16 Inches", fileNames: ["ESv2-16x2.gcode"] },
  { sku: "NYC-ESB2-20", productName: "Empire State Building Lamp V2", variantName: "20 Inches", fileNames: ["ESv2-20x2.gcode"] },

  { sku: "SF-FERRY", productName: "Ferry Building Lamp", variantName: "Standard", fileNames: ["FerryBx2.gcode"] },

  { sku: "NYC-FT-16", productName: "Freedom Tower Lamp", variantName: "16 Inches", fileNames: ["FT-16x5.gcode"] },
  { sku: "NYC-FT-20", productName: "Freedom Tower Lamp", variantName: "20 Inches", fileNames: ["FT-20x3-(x)1.gcode"] },

  { sku: "NYC-FLAT-12", productName: "Flatiron Building Lamp", variantName: "12 Inches", fileNames: ["IR-12x3-(x)1.gcode"] },
  { sku: "NYC-FLAT-15", productName: "Flatiron Building Lamp", variantName: "15 Inches", fileNames: ["IR-15x2-(x)1.gcode"] },

  { sku: "CHI-HAN-16", productName: "John Hancock Center Lamp", variantName: "16 Inches", fileNames: ["JHC-16x5.gcode"] },
  { sku: "CHI-HAN-18", productName: "John Hancock Center Lamp", variantName: "18 Inches", fileNames: ["JHC-20x3.gcode"] },

  { sku: "LA-CH-10", productName: "Los Angeles City Hall Lamp", variantName: "10 Inches", fileNames: ["LAH-10x4.gcode"] },
  { sku: "LA-CH-12", productName: "Los Angeles City Hall Lamp", variantName: "12 Inches", fileNames: ["LAH-12x3.gcode"] },

  { sku: "PHL-LIB1-16", productName: "One Liberty Place Lamp", variantName: "16 Inches", fileNames: ["OneLiberty-16x4.gcode"] },
  { sku: "PHL-LIB1-14", productName: "One Liberty Place Lamp", variantName: "14 Inches", fileNames: ["OneLibery-18x3.gcode"] },

  { sku: "ATL-BOA-16", productName: "Atlanta’s Bank of America Plaza Lamp", variantName: "16 Inches", fileNames: ["PEN-16x3.gcode"] },

  { sku: "BOS-PRU-12", productName: "Boston's Prudential Tower", variantName: "12 Inches", fileNames: ["PRU-12x5.gcode"] },
  { sku: "BOS-PRU-14", productName: "Boston's Prudential Tower", variantName: "14 Inches", fileNames: ["PRU-14x3.gcode"] },

  { sku: "SF-TPD-12", productName: "Transamerica Pyramid Lamp", variantName: "12 Inches", fileNames: ["TPD-12x5-(x)1.gcode"] },
  { sku: "SF-TPD-16", productName: "Transamerica Pyramid Lamp", variantName: "16 Inches", fileNames: ["TPD-16x4-(x)1.gcode"] },

  { sku: "CHI-TRI-10", productName: "Tribune Tower Lamp", variantName: "10 Inches", fileNames: ["TRI-10x3.gcode"] },
  { sku: "CHI-TRI-13", productName: "Tribune Tower Lamp", variantName: "13 Inches", fileNames: ["TRI-13x2.gcode"] },

  { sku: "NYC-TwinTwr", productName: "Twin Towers Lamps", variantName: "Standard", fileNames: ["TT(F)x5-(x).gcode", "TT(M)x5-(x)1.gcode"] },

  { sku: "LA-USB-16", productName: "US Bank Tower Lamp", variantName: "16 Inches", fileNames: ["USB-16x3-(x)1.gcode"] },

  { sku: "CHI-WT-14", productName: "Chicago Water Tower Lamp", variantName: "14 Inches", fileNames: ["WaterTower-12x3-u.gcode"] },
  { sku: "CHI-WT-16", productName: "Chicago Water Tower Lamp", variantName: "16 Inches", fileNames: ["WaterTower-16x2-u.gcode"] },

  { sku: "CHI-SRS-16", productName: "Chicago's Sears Tower Lamp", variantName: "16 Inches", fileNames: ["WLS-16x4-(x1)1.gcode"] },
  { sku: "CHI-SRS-20", productName: "Chicago's Sears Tower Lamp", variantName: "20 Inches", fileNames: ["WLS-20x3-(x)1.gcode"] },

  { sku: "CHI-WRIG-14", productName: "Wrigley Building Lamp", variantName: "14 Inches", fileNames: ["Wrigley-14x3-u.gcode"] },
  { sku: "CHI-WRIG-16", productName: "Wrigley Building Lamp", variantName: "16 Inches", fileNames: ["Wrigley-16x2-u.gcode"] },

  { sku: "NYC-WW-14", productName: "Woolworth Building Lamp", variantName: "14 Inches", fileNames: ["WW-14x3-(x)1.gcode"] },
  { sku: "NYC-WW-12", productName: "Woolworth Building Lamp", variantName: "12 Inches", fileNames: ["WW-16x2-(x)1.gcode"] },
];

async function main() {
  let imported = 0;
  let skipped = 0;

  for (const entry of ENTRIES) {
    const fileName = entry.fileNames.join(", ");
    const [existing] = await db.select().from(gcodeFilesTable).where(eq(gcodeFilesTable.sku, entry.sku));

    if (existing && existing.status !== "needs_gcode") {
      console.log(`SKIP ${entry.sku} — already has a file on record (status: ${existing.status})`);
      skipped++;
      continue;
    }

    let fileRow;
    if (existing) {
      [fileRow] = await db.update(gcodeFilesTable)
        .set({ status: "verified", fileName, currentVersion: 1 })
        .where(eq(gcodeFilesTable.sku, entry.sku))
        .returning();
    } else {
      [fileRow] = await db.insert(gcodeFilesTable).values({
        sku: entry.sku,
        productName: entry.productName,
        variantName: entry.variantName,
        status: "verified",
        fileName,
        currentVersion: 1,
      }).returning();
    }

    await db.insert(gcodeRevisionsTable).values({
      gcodeFileId: fileRow.id,
      versionNumber: 1,
      fileName,
      purpose: "Imported from existing files",
    });

    console.log(`OK   ${entry.sku} — ${fileName}`);
    imported++;
  }

  console.log(`\nDone. Imported ${imported}, skipped ${skipped}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
