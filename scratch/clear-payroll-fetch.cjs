const fs = require("fs");
const dotenv = require("dotenv");
const envConfig = dotenv.parse(fs.readFileSync(".env"));

const headers = {
  "apikey": envConfig.VITE_INSFORGE_ANON_KEY,
  "Authorization": `Bearer ${envConfig.VITE_INSFORGE_ANON_KEY}`,
  "Content-Type": "application/json"
};

async function run() {
  const baseUrl = envConfig.VITE_INSFORGE_URL;

  console.log("Clearing payment_history...");
  const payUrl = `${baseUrl}/rest/v1/payment_history?id=not.is.null`;
  const payRes = await fetch(payUrl, {
    method: "DELETE",
    headers
  });
  console.log("payment_history clear response status:", payRes.status);

  console.log("Clearing allowances...");
  const allowUrl = `${baseUrl}/rest/v1/allowances?id=not.is.null`;
  const allowRes = await fetch(allowUrl, {
    method: "DELETE",
    headers
  });
  console.log("allowances clear response status:", allowRes.status);
}

run().catch(console.error);
