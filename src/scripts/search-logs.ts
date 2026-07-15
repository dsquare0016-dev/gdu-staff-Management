import fs from "fs";
import path from "path";

const logDir = "C:\\Users\\user\\.gemini\\antigravity-ide\\brain\\7de181c1-0fea-4ebf-b895-a1633c4e6706\\.system_generated\\logs";
const logFile = path.join(logDir, "transcript_full.jsonl");

if (fs.existsSync(logFile)) {
  const content = fs.readFileSync(logFile, "utf8");
  const lines = content.split("\n");
  for (const line of lines) {
    if (line.includes("useEffect") && line.includes("not defined")) {
      console.log("MATCHING LINE:", line);
    }
  }
} else {
  console.log("Log file not found:", logFile);
}
