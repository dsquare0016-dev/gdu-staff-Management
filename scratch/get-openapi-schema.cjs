const fs = require("fs");
const dotenv = require("dotenv");
const envConfig = dotenv.parse(fs.readFileSync(".env"));

const headers = {
  "apikey": envConfig.VITE_INSFORGE_ANON_KEY,
  "Authorization": `Bearer ${envConfig.VITE_INSFORGE_ANON_KEY}`,
};

async function run() {
  const url = `${envConfig.VITE_INSFORGE_URL}/rest/v1`;
  console.log("Fetching from:", url);
  const res = await fetch(url, { headers });
  const text = await res.text();
  console.log("Status:", res.status);
  console.log("Response starts with:", text.slice(0, 500));
  try {
    const json = JSON.parse(text);
    fs.writeFileSync("scratch/openapi-schema.json", JSON.stringify(json, null, 2));
    console.log("Saved JSON to scratch/openapi-schema.json");
  } catch (err) {
    console.log("Response is not JSON.");
  }
}

run().catch(console.error);
