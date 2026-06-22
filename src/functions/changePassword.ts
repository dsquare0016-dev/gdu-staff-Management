import { createClient } from "@insforge/sdk";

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

/**
 * Change password endpoint.
 * Expects JSON body: { currentPassword: string, newPassword: string }
 */
export async function changePassword(req: Request): Promise<Response> {
  try {
    const { currentPassword, newPassword } = await req.json();
    if (!currentPassword || !newPassword) {
      return new Response(JSON.stringify({ error: "Missing fields" }), { status: 400 });
    }
    // Get current user via auth session (assuming cookie based)
    const { data: user, error: userError } = await (client.auth as any).getUser();
    if (userError) throw userError;
    // Re‑authenticate to verify current password
    const { error: signInError } = await (client.auth as any).signIn({
      email: user.email,
      password: currentPassword,
    });
    if (signInError) {
      return new Response(JSON.stringify({ error: "Current password incorrect" }), { status: 401 });
    }
    // Update password
    const { error: updateError } = await (client.auth as any).updateUser({
      // @ts-ignore – SDK specifics may vary
      userId: user.id,
      password: newPassword,
    });
    if (updateError) throw updateError;
    return new Response(JSON.stringify({ success: true }));
  } catch (e: any) {
    console.error("changePassword error", e);
    return new Response(JSON.stringify({ error: e.message || "Server error" }), { status: 500 });
  }
}
