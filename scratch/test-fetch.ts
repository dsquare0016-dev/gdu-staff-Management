import insforgeClient from "../src/lib/insforgeClient.js";

async function testFetch() {
  console.log("Querying chat_messages with exact existing columns...");
  const { data, error } = await insforgeClient.database
    .from("chat_messages")
    .select("id, from_staff_id, to_staff_id, body, created_at, attachment_url, attachment_name, attachment_type")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Query failed:", error);
  } else {
    console.log("Query succeeded! Retrieved:", data);
  }
}

testFetch();
