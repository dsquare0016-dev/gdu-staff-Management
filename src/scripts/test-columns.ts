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
    .from("staff")
    .select("*")
    .limit(1);

  if (error) {
    console.error("SELECT LIMIT 1 ERROR:", error);
  } else {
    console.log("COLUMNS IN DATABASE:", Object.keys(data[0] || {}));
  }
}

run();
