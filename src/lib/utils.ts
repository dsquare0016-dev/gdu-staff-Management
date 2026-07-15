import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseNextOfKin(nokStr: string | undefined) {
  if (!nokStr) return { name: "", phone: "", relationship: "", address: "" };
  const trimmed = nokStr.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        name: parsed.name || "",
        phone: parsed.phone || "",
        relationship: parsed.relationship || "",
        address: parsed.address || "",
      };
    } catch {}
  }
  return { name: nokStr, phone: "", relationship: "", address: "" };
}

export function calculateProfileCompletion(staffRecord: any): number {
  if (!staffRecord) return 0;
  const baseFields = [
    "fullName",
    "email",
    "phone",
    "rank",
    "gradeLevel",
    "step",
    "department",
    "position",
    "employmentDate",
    "qualification",
    "gender",
    "dob",
    "state",
    "lga",
    "address",
    "accountName",
    "bankName",
    "accountNumber",
    "mda",
    "nin",
    "bvn",
    "passport",
    "signature",
  ];
  
  let filled = 0;
  baseFields.forEach((field) => {
    const val = staffRecord[field];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      filled++;
    }
  });

  const nok = parseNextOfKin(staffRecord.nextOfKin);
  if (nok.name.trim() !== "") filled++;
  
  const nokPhone = nok.phone || staffRecord.nextOfKinPhone;
  const nokRel = nok.relationship || staffRecord.nextOfKinRelationship;
  const nokAddr = nok.address || staffRecord.nextOfKinAddress;
  
  if (nokPhone && String(nokPhone).trim() !== "") filled++;
  if (nokRel && String(nokRel).trim() !== "") filled++;
  if (nokAddr && String(nokAddr).trim() !== "") filled++;

  // Total fields: 23 base fields + 4 Next of Kin fields = 27 fields
  return Math.round((filled / 27) * 100);
}

