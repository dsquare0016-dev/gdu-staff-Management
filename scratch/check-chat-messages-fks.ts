import insforgeClient from "../src/lib/insforgeClient.js";

async function testInsert() {
  const dbPayload = {
    id: "test-msg-123",
    sender_id: "GDU001",
    receiver_id: "GDU002",
    content: "hi",
    message_type: "text",
    delivery_status: "sent",
    created_at: new Date().toISOString(),
  };

  const { data, error } = await insforgeClient.database.from("chat_messages").insert([dbPayload]);
  if (error) {
    console.error("Failed to insert message:", error);
  } else {
    console.log("Successfully inserted message:", data);
  }
}

testInsert();
