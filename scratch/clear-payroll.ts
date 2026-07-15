import insforgeClient from "../src/lib/insforgeClient.js";

async function clearPayroll() {
  console.log("Deleting all records from payment_history...");
  const { data: payData, error: payError } = await insforgeClient.database
    .from("payment_history")
    .delete()
    .neq("id", "");

  if (payError) {
    console.error("Failed to clear payment_history:", payError);
  } else {
    console.log("Successfully cleared payment_history.");
  }

  console.log("Deleting all records from allowances...");
  const { data: allowData, error: allowError } = await insforgeClient.database
    .from("allowances")
    .delete()
    .neq("id", "");

  if (allowError) {
    console.error("Failed to clear allowances:", allowError);
  } else {
    console.log("Successfully cleared allowances.");
  }
}

clearPayroll();
