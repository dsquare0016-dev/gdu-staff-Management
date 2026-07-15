import fs from "fs";

const file = "c:\\GDU MAIN PORTAL\\gdu-staff-Management\\src\\routes\\staff.tsx";
const content = fs.readFileSync(file, "utf8");
const lines = content.split("\n");
lines.forEach((line, index) => {
  if (line.includes("StaffDialog") || line.includes("function") || line.includes("const StaffDialog")) {
    if (line.includes("StaffDialog")) {
      console.log(`Line ${index + 1}: ${line}`);
    }
  }
});
