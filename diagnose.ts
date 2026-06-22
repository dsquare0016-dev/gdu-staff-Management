import { createClient } from "@insforge/sdk";
import fs from "fs";
import path from "path";

// Read .env
const envFile = fs.readFileSync(".env", "utf8");
const env: Record<string, string> = {};
envFile.split("\n").forEach((line) => {
  if (line && line.includes("=")) {
    const [key, ...vals] = line.split("=");
    env[key.trim()] = vals.join("=").trim();
    process.env[key.trim()] = vals.join("=").trim();
  }
});

const client = createClient({
  baseUrl: env.VITE_INSFORGE_URL,
  anonKey: env.VITE_INSFORGE_ANON_KEY,
});

async function run() {
  console.log("Diagnosing GDU003 / kayodebusari3@gmail.com...");

  // 1. Check Staff table
  console.log("\n--- STAFF TABLE ---");
  const { data: staffById } = await client.database
    .from("staff")
    .select("*")
    .ilike("staff_id", "GDU003")
    .maybeSingle();
  console.log("By staff_id (GDU003):", staffById);

  const { data: staffByEmail } = await client.database
    .from("staff")
    .select("*")
    .ilike("email", "kayodebusari3@gmail.com")
    .maybeSingle();
  console.log("By email (kayodebusari3@gmail.com):", staffByEmail);

  // 2. Check Auth User
  // To check Auth User, we can try to signIn or we need admin client.
  console.log("\n--- AUTHENTICATION ---");
  const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
    email: "kayodebusari3@gmail.com",
    password: "GDU@123",
  });
  console.log("SignIn with GDU@123:", { data: !!signInData?.user, error: signInError?.message });

  const { data: signInData2, error: signInError2 } = await client.auth.signInWithPassword({
    email: "kayodebusari3@gmail.com",
    password: "gdu@123",
  });
  console.log("SignIn with gdu@123:", { data: !!signInData2?.user, error: signInError2?.message });

  // 3. Admin Client to inspect Auth User
  try {
    const adminClient = await import("./src/lib/adminClient.ts").then((m) => m.default);
    console.log("adminClient keys:", Object.keys(adminClient));
    console.log("adminClient.auth keys:", Object.keys(adminClient.auth));
    if (adminClient.auth.admin) {
      console.log("adminClient.auth.admin keys:", Object.keys(adminClient.auth.admin));
    } else {
      console.log("adminClient.auth.admin is undefined!");
    }
  } catch (e: any) {
    console.error("Admin client check failed:", e.message);
  }
}

run();
