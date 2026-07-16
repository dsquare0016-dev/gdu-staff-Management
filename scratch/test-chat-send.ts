import insforgeClient from "../src/lib/insforgeClient.js";

async function testSend() {
  const dbPayload = {
    id: "test-msg-uuid",
    from_staff_id: "GDU001",
    to_staff_id: "GDU002",
    body: "hello",
    created_at: new Date().toISOString(),
  };

  console.log("Inserting test payload...");
  const { data, error } = await insforgeClient.database.from("chat_messages").insert([dbPayload]);
  if (error) {
    console.error("Insert failed with error:", error);
  } else {
    console.log("Insert succeeded!", data);
  }
}

testSend();
