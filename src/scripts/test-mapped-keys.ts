import { createClient } from "@insforge/sdk";
import fs from "fs";

// Read .env
const envFile = fs.readFileSync(".env", "utf8");
const env: Record<string, string> = {};
envFile.split("\n").forEach((line) => {
  if (line && line.includes("=")) {
    const [key, ...vals] = line.split("=");
    env[key.trim()] = vals.join("=").trim();
  }
});

const client = createClient({
  baseUrl: env.VITE_INSFORGE_URL,
  anonKey: env.VITE_INSFORGE_ANON_KEY,
});

// Copy snakeToCamel and mapObjKeys from store.ts
function snakeToCamel(str: string): string {
  return str.replace(/([-_][a-z])/g, (group) =>
    group.toUpperCase().replace("-", "").replace("_", "")
  );
}

function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function mapObjKeys(obj: any, transform: (s: string) => string): any {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map((x) => mapObjKeys(x, transform));
  const out: any = {};
  for (const k of Object.keys(obj)) {
    let newKey = transform(k);
    if (k === "from" && transform === camelToSnake) newKey = "from_staff_id";
    if (k === "to" && transform === camelToSnake) newKey = "to_staff_id";
    if (k === "from_staff_id" && transform === snakeToCamel) newKey = "from";
    if (k === "to_staff_id" && transform === snakeToCamel) newKey = "to";
    out[newKey] = mapObjKeys(obj[k], transform);
  }
  return out;
}

async function run() {
  const { data: staffById } = await client.database
    .from("staff")
    .select("*")
    .ilike("staff_id", "GDU003")
    .maybeSingle();

  console.log("RAW FROM DB:", staffById);
  if (staffById) {
    const mapped = mapObjKeys(staffById, snakeToCamel);
    console.log("MAPPED TO CAMELCASE:", mapped);
  }
}

run();
