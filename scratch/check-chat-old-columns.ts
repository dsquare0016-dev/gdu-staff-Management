import insforgeClient from "../src/lib/insforgeClient.js";

async function testQuery() {
  console.log("Querying chat_messages with old column names...");
  const { data, error } = await insforgeClient.database
    .from("chat_messages")
    .select("id, from_staff_id, to_staff_id, body")
    .limit(1);

  if (error) {
    console.error("Query failed with old column names:", error);
  } else {
    console.log("Query succeeded! Columns exist. Data:", data);
  }
}

testQuery();
