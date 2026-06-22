import insforgeClient from "./src/lib/insforgeClient.js";

async function testQuery() {
  console.log("Querying chat_messages to find column names...");
  const { data, error } = await insforgeClient.database.from("chat_messages").select("*").limit(1);
  if (error) {
    console.error("Query failed:", error);
  } else {
    if (data && data.length > 0) {
      console.log("Row keys:", Object.keys(data[0]));
      console.log("Row data:", data[0]);
    } else {
      console.log("Table is empty, unable to infer schema from data.");
    }
  }
}

testQuery();
