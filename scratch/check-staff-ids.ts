import insforgeClient from "../src/lib/insforgeClient.js";

async function checkStaff() {
  console.log("Querying staff table...");
  const { data, error } = await insforgeClient.database
    .from("staff")
    .select("id, staff_id, email, full_name, role");

  if (error) {
    console.error("Failed to query staff table:", error);
    return;
  }

  console.log("Staff records:", data);
}

checkStaff();
