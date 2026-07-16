import insforgeClient from "../src/lib/insforgeClient.js";

async function testUpdate() {
  console.log("Signing in as Davidson...");
  const { data: authData, error: authError } = await insforgeClient.auth.signInWithPassword({
    email: "princedavidsonekaidiong@gmail.com",
    password: "GDU@kogi2026",
  });

  if (authError) {
    console.error("Sign in failed:", authError.message);
    return;
  }

  console.log("Logged in successfully! UUID:", authData.user.id);

  console.log("Attempting to update staff id...");
  const { data, error } = await insforgeClient.database
    .from("staff")
    .update({ id: authData.user.id })
    .eq("staff_id", "GDU003")
    .select();

  if (error) {
    console.error("Update failed:", error);
  } else {
    console.log("Update succeeded!", data);
  }
}

testUpdate();
