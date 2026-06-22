import insforgeClient from "./src/lib/insforgeClient.js";

async function testInsert() {
  console.log("Inserting minimal mapped object...");
  const dbPayload = {
    id: "test_" + Date.now(),
    from_staff_id: "test_sender",
    to_staff_id: "test_receiver",
    body: "test message",
    created_at: new Date().toISOString(),
  };

  const { data, error } = await insforgeClient.database
    .from("chat_messages")
    .insert([dbPayload])
    .select();
  if (error) {
    console.error("Insert failed:", error);
  } else {
    console.log("Insert succeeded:", data);
  }
}

testInsert();
