import fs from "fs";
import path from "path";

function walk(dir: string, callback: (filePath: string) => void) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (file !== "node_modules" && file !== ".git" && file !== "dist") {
        walk(fullPath, callback);
      }
    } else {
      callback(fullPath);
    }
  }
}

console.log("Scanning files for 'chat_messages'...");
walk(".", (filePath) => {
  if (filePath.endsWith(".ts") || filePath.endsWith(".tsx")) {
    const content = fs.readFileSync(filePath, "utf8");
    if (content.includes('from("chat_messages")') || content.includes("from('chat_messages')")) {
      console.log(`Found reference in: ${filePath}`);
    }
  }
});
