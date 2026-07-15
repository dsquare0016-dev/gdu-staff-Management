import { createClient } from "@insforge/sdk";
import fs from "fs";

const envFile = fs.readFileSync(".env", "utf8");
const env: Record<string, string> = {};
envFile.split("\n").forEach((line) => {
  if (line && line.includes("=")) {
    const [key, ...vals] = line.split("=");
    env[key.trim()] = vals.join("=").trim();
  }
});

const client = createClient({
  baseUrl: env.VITE_INSFORGE_URL,
  anonKey: env.VITE_INSFORGE_ANON_KEY,
});

async function run() {
  console.log("Renaming Administrative to Administration...");
  const { data: renameData, error: renameErr } = await client.database
    .from("departments")
    .update({ name: "Administration" })
    .eq("id", "1zpf5st4");
  
  if (renameErr) {
    console.error("Failed to rename Administrative:", renameErr);
  } else {
    console.log("Rename successful:", renameData);
  }

  const missingDepts = [
    {
      id: "d3",
      name: "Finance and Accounts",
      head: "None",
      description: "Payroll, allowances and financial control",
      staff_count: 1,
      status: "Active"
    },
    {
      id: "d4",
      name: "ICT and Operations",
      head: "None",
      description: "Technology, infrastructure and operations",
      staff_count: 1,
      status: "Active"
    },
    {
      id: "d5",
      name: "Strategy and Delivery",
      head: "None",
      description: "Programme delivery and governance reform",
      staff_count: 0,
      status: "Active"
    }
  ];

  console.log("Inserting missing departments...");
  const { data: insertData, error: insertErr } = await client.database
    .from("departments")
    .upsert(missingDepts);
  
  if (insertErr) {
    console.error("Failed to insert missing departments:", insertErr);
  } else {
    console.log("Insert successful:", insertData);
  }

  // Double check all departments
  const { data: finalDepts } = await client.database.from("departments").select("*");
  console.log("FINAL DEPARTMENTS IN DATABASE:", finalDepts);
}

run();
