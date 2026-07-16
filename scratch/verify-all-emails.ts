import adminClient from "../src/lib/adminClient.js";

async function verifyAll() {
  console.log("Fetching users from auth...");
  try {
    // InsForge admin auth lists users or we can update via database query
    const { data: users, error: listError } = await adminClient.database
      .from("auth.users")
      .select("id, email, email_verified");

    if (listError) {
      console.error("Failed to query auth.users:", listError);
      return;
    }

    console.log(`Found ${users?.length || 0} users in auth.users.`);
    for (const u of users || []) {
      if (!u.email_verified) {
        console.log(`Verifying email for ${u.email}...`);
        const { error: updateError } = await adminClient.database
          .from("auth.users")
          .update({ email_verified: true })
          .eq("id", u.id);
        
        if (updateError) {
          console.error(`Failed to verify ${u.email}:`, updateError);
        } else {
          console.log(`Verified ${u.email} successfully.`);
        }
      } else {
        console.log(`${u.email} is already verified.`);
      }
    }
  } catch (err) {
    console.error("Exception during verifyAll:", err);
  }
}

verifyAll();
