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

async function run() {
  const { data, error } = await client.database
    .rpc("get_routines"); // let's try querying information_schema via select first

  // Let's query information_schema.routines
  const { data: routines, error: routinesError } = await client.database
    .from("pg_catalog.pg_proc") // wait, PostgREST might not expose pg_catalog. We'll try.
    .select("*")
    .limit(1);

  console.log("pg_proc:", routines, routinesError);
}

run();
