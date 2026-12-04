import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { fangraphsRankings } from "../../db/schema.js";
import { asc, sql } from "drizzle-orm";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const normName = (s: unknown) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

function rowToPlayer(row: typeof fangraphsRankings.$inferSelect) {
  return {
    n: row.name,
    pos: row.pos,
    org: row.org,
    rk: row.rk,
    age: row.age != null ? Number(row.age) : null,
    hit: row.hit,
    pwr_g: row.pwrG,
    pwr_r: row.pwrR,
    spd: row.spd,
    fld: row.fld,
    fv: row.fv,
    hh: row.hh != null ? Number(row.hh) : null,
    cs: row.cs,
  };
}

export default async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (req.method === "GET") {
    const rows = await db
      .select()
      .from(fangraphsRankings)
      .orderBy(sql`${fangraphsRankings.rk} IS NULL`, asc(fangraphsRankings.rk));
    return Response.json(rows.map(rowToPlayer), { headers: CORS });
  }

  if (req.method === "POST") {
    const body = await req.json();
    const rows: Record<string, unknown>[] = Array.isArray(body) ? body : body.rows;
    if (!Array.isArray(rows)) {
      return Response.json({ error: "rows array is required" }, { status: 400, headers: CORS });
    }

    // Every import is a full snapshot of the current FanGraphs scouting list — replace
    // the whole table rather than merging, so a player who drops out of the export (e.g.
    // after making their MLB debut) actually disappears instead of lingering forever.
    const values = rows
      .map((r) => ({
        name: String(r.n || "").trim(),
        nameNorm: normName(r.n),
        pos: (r.pos as string) || null,
        org: (r.org as string) || null,
        rk: r.rk != null && !Number.isNaN(Number(r.rk)) ? Math.round(Number(r.rk)) : null,
        age: r.age != null && !Number.isNaN(Number(r.age)) ? String(r.age) : null,
        hit: (r.hit as string) || null,
        pwrG: (r.pwr_g as string) || null,
        pwrR: (r.pwr_r as string) || null,
        spd: (r.spd as string) || null,
        fld: (r.fld as string) || null,
        fv: (r.fv as string) || null,
        hh: r.hh != null && !Number.isNaN(Number(r.hh)) ? String(r.hh) : null,
        cs: (r.cs as string) || null,
      }))
      .filter((r) => r.name && r.nameNorm);

    // The CSV export occasionally repeats a name (two prospects who normalize the same,
    // or a duplicated row) — nameNorm is unique, so inserting as-is would throw and abort
    // the whole import. Collapse duplicates here instead, preferring whichever copy has
    // a rank.
    const deduped = new Map<string, (typeof values)[number]>();
    for (const v of values) {
      const existing = deduped.get(v.nameNorm);
      if (!existing || (existing.rk == null && v.rk != null)) {
        deduped.set(v.nameNorm, v);
      }
    }
    const finalValues = [...deduped.values()];

    const result = await db.transaction(async (tx) => {
      await tx.delete(fangraphsRankings);
      if (finalValues.length) {
        await tx.insert(fangraphsRankings).values(finalValues);
      }
      return tx
        .select()
        .from(fangraphsRankings)
        .orderBy(sql`${fangraphsRankings.rk} IS NULL`, asc(fangraphsRankings.rk));
    });

    return Response.json(result.map(rowToPlayer), { status: 201, headers: CORS });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405, headers: CORS });
};

export const config: Config = { path: "/api/fangraphs" };
