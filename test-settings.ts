import insforgeClient from "./src/lib/insforgeClient.js";

async function testAppSettings() {
  console.log("Fetching app_settings...");
  const { data, error } = await insforgeClient.database.from("app_settings").select("*").limit(1);

  if (error) {
    console.error("Fetch error:", error);
  } else {
    console.log("Data:", data);
  }
}

testAppSettings();
