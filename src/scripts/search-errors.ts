import fs from "fs";
import path from "path";

const logDir = "C:\\Users\\user\\.gemini\\antigravity-ide\\brain\\7de181c1-0fea-4ebf-b895-a1633c4e6706\\.system_generated\\logs";
const logFile = path.join(logDir, "transcript_full.jsonl");

if (fs.existsSync(logFile)) {
  const content = fs.readFileSync(logFile, "utf8");
  const lines = content.split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type === "CAPTURE_BROWSER_CONSOLE_LOGS" || (obj.content && obj.content.includes("useEffect"))) {
        console.log(`\n--- STEP ${obj.step_index} (${obj.type}) ---`);
        console.log(obj.content);
      }
    } catch (e) {
      // ignore JSON parse error for incomplete lines
    }
  }
} else {
  console.log("Log file not found:", logFile);
}
