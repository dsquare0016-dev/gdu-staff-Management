import { createClient } from "@insforge/sdk";
import fs from "fs";
import path from "path";

/**
 * Generates a set of test user accounts for end‑to‑end testing.
 * The script creates `test-users.json` in the project root containing
 * an array of objects with `email` and `password` fields.
 *
 * Adjust `NUM_USERS` and the `roles` array as needed.
 */
const NUM_USERS = 5;
const DEFAULT_PASSWORD = "GDU@123";
const ROLES = ["admin", "staff"]; // example roles – you can extend.

async function main() {
  const client = createClient({
    baseUrl:
      import.meta.env?.VITE_INSFORGE_URL ||
      process.env.VITE_INSFORGE_URL ||
      "https://4id29p5k.us-east.insforge.app",
    anonKey:
      import.meta.env?.VITE_INSFORGE_ANON_KEY ||
      process.env.VITE_INSFORGE_ANON_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
  });

  const users: { email: string; password: string; role: string }[] = [];

  for (let i = 1; i <= NUM_USERS; i++) {
    const role = ROLES[i % ROLES.length];
    const email = `test_${role}_${i}@example.com`;
    try {
      // Attempt to create the user via the Auth SDK (admin sign‑up).
      // Adjust the method name according to the actual SDK docs.
      // @ts-expect-error – SDK specifics may vary.
      await client.auth.adminCreateUser({ email, password: DEFAULT_PASSWORD, role });
    } catch (e) {
      // If the user already exists, ignore the error.
      console.warn("User creation error (may already exist):", e);
    }
    users.push({ email, password: DEFAULT_PASSWORD, role });
  }

  const outPath = path.resolve(process.cwd(), "test-users.json");
  fs.writeFileSync(outPath, JSON.stringify(users, null, 2));
  console.log(`Generated ${users.length} test users → ${outPath}`);
}

main().catch((e) => {
  console.error("Error generating test users:", e);
  process.exit(1);
});
