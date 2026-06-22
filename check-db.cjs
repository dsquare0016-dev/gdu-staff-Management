const { createClient } = require("@insforge/sdk");
const fs = require("fs");
const dotenv = require("dotenv");
const envConfig = dotenv.parse(fs.readFileSync(".env"));

const client = createClient({
  baseUrl: envConfig.VITE_INSFORGE_URL,
  anonKey: envConfig.VITE_INSFORGE_ANON_KEY,
});

async function run() {
  const { data, error } = await client.database
    .from("staff")
    .select("*")
    .ilike("staff_id", "%GDU003%");
  console.log("Staff table query:", data, error);
}

run();
