import { createClient } from "@insforge/sdk";
import fs from "fs";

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

async function run() {
  const { data: staff, error: staffErr } = await client.database
    .from("staff")
    .select("staff_id, full_name, department");
  
  const deptsUsed = new Set(staff?.map(s => s.department));
  console.log("DEPARTMENTS USED BY STAFF:", Array.from(deptsUsed));
  console.log("STAFF DATA:", staff);
}

run();
