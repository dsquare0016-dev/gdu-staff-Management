const { createClient } = require("@insforge/sdk");
const fs = require("fs");
const dotenv = require("dotenv");
const envConfig = dotenv.parse(fs.readFileSync(".env"));

const client = createClient({
  baseUrl: envConfig.VITE_INSFORGE_URL,
  anonKey: envConfig.VITE_INSFORGE_ANON_KEY,
});

async function clearPayroll() {
  console.log("Deleting all records from payment_history...");
  const { data: payData, error: payError } = await client.database
    .from("payment_history")
    .delete()
    .neq("id", "");

  if (payError) {
    console.error("Failed to clear payment_history:", payError);
  } else {
    console.log("Successfully cleared payment_history.");
  }

  console.log("Deleting all records from allowances...");
  const { data: allowData, error: allowError } = await client.database
    .from("allowances")
    .delete()
    .neq("id", "");

  if (allowError) {
    console.error("Failed to clear allowances:", allowError);
  } else {
    console.log("Successfully cleared allowances.");
  }
}

clearPayroll();
