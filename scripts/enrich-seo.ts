import "dotenv/config";
import { enrichPendingPostsBatch } from "../lib/seo-enrichment";

async function main() {
  const limitArg = Number(process.argv[2] || "15");
  const force = process.argv.includes("--force");
  const limit = Number.isFinite(limitArg) && limitArg > 0 ? limitArg : 15;

  console.log(`Enriching up to ${limit} posts (force=${force})...`);
  const result = await enrichPendingPostsBatch(limit, force);
  console.log("Done:", result);
  process.exit(0);
}

main().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});