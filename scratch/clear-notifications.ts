import insforgeClient from "../src/lib/insforgeClient.js";

async function clearNotifications() {
  console.log("Deleting all records from notifications...");
  const { data, error } = await insforgeClient.database
    .from("notifications")
    .delete()
    .neq("id", "");

  if (error) {
    console.error("Failed to clear notifications:", error);
  } else {
    console.log("Successfully cleared notifications.");
  }
}

clearNotifications();
