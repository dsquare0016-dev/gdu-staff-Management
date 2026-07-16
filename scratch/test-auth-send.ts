import insforgeClient from "../src/lib/insforgeClient.js";

async function testAuthSend() {
  console.log("Signing in as Super Admin...");
  const { data: authData, error: authError } = await insforgeClient.auth.signInWithPassword({
    email: "kogigdu@gmail.com",
    password: "GDU@kogi2026",
  });

  if (authError) {
    console.error("Sign in failed:", authError);
    return;
  }
  console.log("Sign in successful. User ID:", authData.user.id);

  const dbPayload = {
    id: "test-auth-msg-1",
    from_staff_id: "GDUADMIN",
    to_staff_id: "GDU002",
    body: "authenticated hello",
    created_at: new Date().toISOString(),
  };

  console.log("Inserting message with authenticated session...");
  const { data, error } = await insforgeClient.database.from("chat_messages").insert([dbPayload]);
  if (error) {
    console.error("Insert failed with error:", error);
  } else {
    console.log("Insert succeeded!", data);
  }
}

testAuthSend();
