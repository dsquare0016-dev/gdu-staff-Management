import dotenv from "dotenv";
dotenv.config();

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

// Email endpoint handling imports
import { createClient } from "@insforge/sdk";

// Initialize client for potential use (not strictly needed for email sending)
const emailClient = createClient({
  baseUrl: process.env.INSFORGE_URL || "https://4id29p5k.us-east.insforge.app",
  anonKey: process.env.INSFORGE_ANON_KEY,
});

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// Helper to handle email API requests
async function handleEmailApi(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ sent: false, error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }
  const secret =
    request.headers.get("x-api-secret") ||
    request.headers.get("authorization")?.replace("Bearer ", "");
  if (process.env.EMAIL_API_SECRET && secret !== process.env.EMAIL_API_SECRET) {
    return new Response(JSON.stringify({ sent: false, error: "Unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  const { to, subject, html } = await request.json();
  const apiUrl = process.env.RESEND_API_URL || "https://api.resend.com/emails";
  const apiKey = process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ sent: false, error: "Email API key not configured" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  const fromEmail = process.env.FROM_EMAIL || "onboarding@resend.dev";
  const actualTo = fromEmail === "onboarding@resend.dev" ? "kogigdu@gmail.com" : to;

  console.log("[/api/email] --- EMAIL DELIVERY ATTEMPT ---");
  console.log("[/api/email] RESEND_API_KEY exists:", !!apiKey);
  console.log("[/api/email] FROM_EMAIL being used:", fromEmail);
  console.log("[/api/email] Recipient email (to):", to);
  console.log("[/api/email] Actual Recipient (actualTo):", actualTo);

  const resp = await fetch(apiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `GDU Portal <${fromEmail}>`,
      to: actualTo,
      subject,
      html,
    }),
  });
  const result = await resp.json();

  console.log("[/api/email] Resend API HTTP status:", resp.status);
  console.log("[/api/email] Resend response body:", JSON.stringify(result));

  if (!resp.ok) {
    return new Response(
      JSON.stringify({ sent: false, error: result?.error || "Email provider error" }),
      {
        status: resp.status,
        headers: { "content-type": "application/json" },
      },
    );
  }
  return new Response(JSON.stringify({ sent: true, id: result.id }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    console.log("src/server.ts fetch incoming URL:", request.url);
    console.log(
      "src/server.ts fetch headers:",
      JSON.stringify(Object.fromEntries(request.headers.entries())),
    );
    const url = new URL(request.url);
    // Handle email API endpoint before SSR
    if (url.pathname === "/api/email") {
      return await handleEmailApi(request);
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      console.log("src/server.ts handler.fetch response status:", response.status);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error("src/server.ts caught error:", error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
