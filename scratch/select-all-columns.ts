import insforgeClient from "../src/lib/insforgeClient.js";

async function run() {
  const { data, error } = await insforgeClient.database.from("chat_messages").select("*");
  if (error) {
    console.error("Query failed:", error);
  } else {
    console.log("Data retrieved:", data);
    if (data && data.length > 0) {
      console.log("Columns:", Object.keys(data[0]));
    } else {
      console.log("No data in chat_messages table.");
    }
  }
}

run();
