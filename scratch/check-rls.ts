import insforgeClient from "../src/lib/insforgeClient.js";

async function checkRLS() {
  const { data, error } = await insforgeClient.database.rpc("execute_sql", {
    query: "SELECT policyname, cmd, qual, with_check FROM pg_policies WHERE tablename = 'chat_messages';"
  });

  if (error) {
    // If execute_sql RPC doesn't exist, we can try selecting from pg_policies directly via select
    console.log("RPC query failed. Trying direct query...");
    const { data: directData, error: directError } = await insforgeClient.database
      .from("pg_policies")
      .select("*")
      .eq("tablename", "chat_messages");
    
    if (directError) {
      console.error("Direct query failed:", directError);
    } else {
      console.log("Policies:", directData);
    }
  } else {
    console.log("Policies via RPC:", data);
  }
}

checkRLS();
