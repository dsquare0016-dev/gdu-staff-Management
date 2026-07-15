import insforgeClient from "../src/lib/insforgeClient.js";

async function testAll() {
  const candidateColumns = [
    "id",
    "conversation_id",
    "from_staff_id",
    "to_staff_id",
    "body",
    "message_type",
    "delivery_status",
    "read_at",
    "created_at",
    "updated_at",
    "attachment_url",
    "attachment_name",
    "attachment_type"
  ];

  console.log("Testing columns one by one...");
  for (const col of candidateColumns) {
    const { error } = await insforgeClient.database
      .from("chat_messages")
      .select(col)
      .limit(1);
    if (error) {
      console.log(`Column '${col}': NOT FOUND (${error.message})`);
    } else {
      console.log(`Column '${col}': EXISTS`);
    }
  }
}

testAll();
