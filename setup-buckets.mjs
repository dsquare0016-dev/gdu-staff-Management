import { createAdminClient } from "@insforge/sdk";
import dotenv from "dotenv";

dotenv.config();

const adminClient = createAdminClient({
  baseUrl: process.env.INSFORGE_URL || process.env.VITE_INSFORGE_URL || "https://4id29p5k.us-east.insforge.app",
  apiKey: process.env.INSFORGE_API_KEY || process.env.VITE_INSFORGE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
});

async function setupBuckets() {
  const buckets = ["attachments", "documents", "voice-notes", "chat-images"];
  for (const bucket of buckets) {
    try {
      const { data, error } = await adminClient.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: 10485760, // 10MB
      });
      if (error) {
        if (error.message && error.message.includes("already exists")) {
          console.log(`Bucket ${bucket} already exists.`);
        } else {
          console.error(`Error creating bucket ${bucket}:`, error);
        }
      } else {
        console.log(`Bucket ${bucket} created successfully.`);
      }
    } catch (err) {
      console.error(`Failed to create bucket ${bucket}:`, err.message);
    }
  }
}

setupBuckets();
