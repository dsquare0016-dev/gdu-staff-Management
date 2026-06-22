import { createClient } from "@insforge/sdk";

// Placeholder email sending function for OTP verification
// In a real implementation, integrate with a proper email service (e.g., SendGrid, Resend)
export async function sendEmailTemplate({
  staffId,
  template,
  data,
}: {
  staffId: string;
  template: string;
  data: any;
}) {
  // Fetch staff email from the `staff` table
  const client = createClient({
    baseUrl:
      import.meta.env?.VITE_INSFORGE_URL ||
      process.env.VITE_INSFORGE_URL ||
      "https://4id29p5k.us-east.insforge.app",
    anonKey:
      import.meta.env?.VITE_INSFORGE_ANON_KEY ||
      process.env.VITE_INSFORGE_ANON_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
  });

  const { data: staff, error: staffErr } = await client.database
    .from("staff")
    .select("email")
    .eq("staff_id", staffId)
    .maybeSingle();
  if (staffErr) throw staffErr;
  const email = staff?.email;
  if (!email) throw new Error("Staff email not found");

  // Simple console log to simulate sending email
  console.log(`Sending ${template} email to ${email} with data:`, data);
  // In production, replace with actual email service call
  return { success: true };
}
