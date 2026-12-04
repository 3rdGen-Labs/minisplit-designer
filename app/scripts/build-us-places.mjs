#!/usr/bin/env node
// Builds src/data/us-places.json: city/town/CDP name and centroid per state, for matching "City, ST" to the
// nearest design-weather station when the city has no station of its own.
//
//   node scripts/build-us-places.mjs [path/to/2024_Gaz_place_national.txt]
//
// Source: US Census Bureau Gazetteer Files, Places (public domain, https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html).
// Without an argument the file is downloaded. Output: { source, places: { ST: [[name, lat, lon], ...] } }.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const URL_ZIP = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "us-places.json");

let text;
if (process.argv[2]) text = fs.readFileSync(process.argv[2], "utf8");
else {
  const zip = Buffer.from(await (await fetch(URL_ZIP)).arrayBuffer());
  const tmp = fs.mkdtempSync("gaz-");
  fs.writeFileSync(path.join(tmp, "g.zip"), zip);
  text = execFileSync("unzip", ["-p", path.join(tmp, "g.zip")], { maxBuffer: 1 << 28 }).toString("utf8");
  fs.rmSync(tmp, { recursive: true });
}

const SUFFIX = /\s+(city|town|village|borough|municipality|CDP|city and borough|\(balance\)|comunidad|zona urbana|urban county|unified government|metropolitan government|consolidated government|county)(\s+\(balance\))?$/i;
const places = {};
for (const line of text.split(/\r?\n/).slice(1)) {
  const f = line.split("\t").map((s) => s.trim());
  if (f.length < 12) continue;
  const [st, , , raw] = f;
  const lat = Number(f[10]);
  const lon = Number(f[11]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  let name = raw;
  for (let i = 0; i < 2; i++) name = name.replace(SUFFIX, "");
  const list = (places[st] ??= []);
  if (!list.some((p) => p[0].toLowerCase() === name.toLowerCase())) list.push([name, Math.round(lat * 1000) / 1000, Math.round(lon * 1000) / 1000]);
}
for (const st of Object.keys(places)) places[st].sort((a, b) => a[0].localeCompare(b[0]));
fs.writeFileSync(OUT, JSON.stringify({ source: "US Census Bureau Gazetteer Files 2024, Places (public domain)", places }).replace(/\],\[/g, "],\n[") + "\n");
console.log(`${Object.values(places).reduce((n, l) => n + l.length, 0)} places`);
