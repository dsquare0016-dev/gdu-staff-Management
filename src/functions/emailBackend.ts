import { createClient } from "@insforge/sdk";
import type { IncomingMessage, ServerResponse } from "http";

// Initialize InsForge client for potential auth operations (not needed for email sending)
const client = createClient({
  baseUrl: process.env.INSFORGE_URL || "https://4id29p5k.us-east.insforge.app",
  anonKey: process.env.INSFORGE_ANON_KEY,
});

/**
 * Simple backend email handler.
 * Expect JSON body: { to, subject, html }
 * Uses server‑side env variables EMAIL_API_KEY and EMAIL_API_URL.
 */
export async function handleEmailRequest(req: IncomingMessage, res: ServerResponse) {
  try {
    // Verify secret to protect endpoint
    // If a secret is defined in the environment, enforce it for protection
    if (process.env.EMAIL_API_SECRET) {
      const secret = req.headers["x-api-secret"] as string | undefined;
      if (secret !== process.env.EMAIL_API_SECRET) {
        res.statusCode = 401;
        res.end(JSON.stringify({ sent: false, error: "Unauthorized" }));
        return;
      }
    }
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.end(JSON.stringify({ sent: false, error: "Method not allowed" }));
      return;
    }
    const chunks: Uint8Array[] = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
      to: string;
      subject: string;
      html: string;
    };
    const apiUrl = process.env.EMAIL_API_URL || "https://api.resend.com/emails";
    const apiKey = process.env.EMAIL_API_KEY;
    if (!apiKey) {
      res.statusCode = 500;
      res.end(JSON.stringify({ sent: false, error: "Email API key not configured" }));
      return;
    }
    const resp = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "GDU Portal <no-reply@gdu.gov.ng>",
        to: body.to,
        subject: body.subject,
        html: body.html,
      }),
    });
    const result = await resp.json();
    if (!resp.ok) {
      res.statusCode = resp.status;
      res.end(JSON.stringify({ sent: false, error: result?.error || "Email provider error" }));
      return;
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ sent: true, id: result.id }));
  } catch (e: any) {
    console.error("[backend email]", e);
    res.statusCode = 500;
    res.end(JSON.stringify({ sent: false, error: e.message }));
  }
}
