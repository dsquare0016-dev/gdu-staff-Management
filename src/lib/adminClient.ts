import { createAdminClient } from "@insforge/sdk";

// Admin client should be used only in server-side code (e.g., API routes, server functions)
// Ensure INSFORGE_API_KEY is stored securely in environment variables and never exposed to the browser.
const adminClient = createAdminClient({
  baseUrl:
    process.env.INSFORGE_URL ||
    process.env.VITE_INSFORGE_URL ||
    "https://4id29p5k.us-east.insforge.app",
  apiKey:
    process.env.INSFORGE_API_KEY ||
    process.env.VITE_INSFORGE_ANON_KEY ||
    (import.meta.env && import.meta.env.VITE_INSFORGE_ANON_KEY) ||
    "",
});

export default adminClient;
