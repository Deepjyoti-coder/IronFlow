import { drizzle } from "drizzle-orm/d1";
import { getRequestD1 } from "../lib/db-context";
import * as schema from "./schema";

export function getDb() {
  const d1 = getRequestD1();
  if (!d1) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable in this runtime."
    );
  }

  return drizzle(d1, { schema });
}
