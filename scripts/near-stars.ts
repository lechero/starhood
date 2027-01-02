// The nearest stars, as the stars of Void Mogul know them.
//   node --import tsx scripts/near-stars.ts [database]
//
// Takes every system within 16.5 light-years out of the local catalogue (the
// CNS5 and the NASA Exoplanet Archive, as `scripts/ingest.ts` fetched them)
// and writes them to `src/data/near-stars.json`, small enough to travel with
// the game. Nothing is invented here. What the game adds in its own words is
// in `src/lib/uncharted/star-data.ts`.
import { writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { EARTH_MASS_KG, EARTH_RADIUS_KM, PC_LY } from '../src/lib/astro/constants';

const db = new DatabaseSync(process.argv[2] ?? 'data/starhood.db', { readOnly: true });
/** The archive files these planets under another name of the same star, at a distance that does not fit. */
const alsoAs: Record<string, string> = { 'luyten-s-star': 'gj-273', 'lalande-21185': 'gj-411' };
const round = (n: number, digits = 3) => Number(n.toPrecision(digits));

type Row = Record<string, string | number | null>;
const bodies = db.prepare('select data from bodies where system_id = ? order by position');
const planetsOf = (id: string) =>
  (bodies.all(id) as { data: string }[]).map((b) => JSON.parse(b.data)).filter((b) => b.kind === 'planet').map((b) => ({
    name: b.name,
    earths: round(b.massKg / EARTH_MASS_KG),
    radius: round(b.radiusKm / EARTH_RADIUS_KM),
    au: round(b.orbit.a),
    days: round(360 / b.orbit.n, 4),
    tempK: Math.round(b.tempK),
    year: b.discovery?.year,
    method: b.discovery?.method,
  })).sort((a, b) => a.au - b.au);
const stars = (db.prepare("select * from systems where distance_pc < 5.06 and id <> 'sol' order by distance_pc").all() as Row[]).map((r) => {
  const star = (bodies.all(r.id) as { data: string }[]).map((b) => JSON.parse(b.data)).find((b) => b.kind === 'star');
  return {
    id: r.id,
    name: r.alias ?? r.name,
    ra: round(Number(r.ra_deg), 7),
    dec: round(Number(r.dec_deg), 7),
    ly: round(Number(r.distance_pc) * PC_LY, 4),
    type: r.spectral_type ?? undefined,
    tempK: r.star_temp_k ? Math.round(Number(r.star_temp_k)) : undefined,
    mag: r.abs_mag ?? undefined,
    color: r.star_color,
    /** Radius in suns. Worked out from light and heat where nobody measured it. */
    radius: r.star_temp_k ? round(star.radiusKm / 695_700) : undefined,
    planets: planetsOf(String(r.id)).concat(alsoAs[String(r.id)] ? planetsOf(alsoAs[String(r.id)]) : []),
  };
});
writeFileSync('src/data/near-stars.json', '[\n' + stars.map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]\n');
console.log(stars.length, 'stars,', stars.reduce((n, s) => n + s.planets.length, 0), 'planets');
