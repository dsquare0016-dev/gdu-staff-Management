const fs = require("fs");
console.log("Checking all keys in process.env:");
const keys = Object.keys(process.env).filter(
  (k) =>
    k.toLowerCase().includes("key") ||
    k.toLowerCase().includes("admin") ||
    k.toLowerCase().includes("service") ||
    k.toLowerCase().includes("supabase") ||
    k.toLowerCase().includes("insforge"),
);
console.log(keys);
