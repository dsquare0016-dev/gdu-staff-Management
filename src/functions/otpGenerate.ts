import { createClient } from '@insforge/sdk';
import { sendOtpEmail } from '../lib/emailService';
import { DATABASE_MODE } from '@/config/databaseMode';
import bcrypt from 'bcryptjs';

const client = createClient({
  baseUrl: (import.meta.env?.VITE_INSFORGE_URL as string) || 'https://4id29p5k.us-east.insforge.app',
  anonKey: (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc',
});

/** Browser-safe UUID using the Web Crypto API */
function generateId(): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  // Fallback: generate a v4-style UUID manually
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Generate a 6‑digit OTP, store its hash in the `staff_otps` table and send email via template.
 * @param staffId The staff ID (database uuid) to associate the OTP with.
 */
export async function generateOtp(
  staffId: string,
  captchaToken?: string
): Promise<{ success: boolean; emailSent: boolean; error?: string }> {
  if (DATABASE_MODE === 'mock') {
    return { success: true, emailSent: false };
  }

  // Optional CAPTCHA verification (if enabled via env)
  if (import.meta.env?.VITE_CAPTCHA_ENABLED === 'true') {
    if (!captchaToken) {
      return { success: false, emailSent: false, error: 'CAPTCHA verification required.' };
    }
  }

  try {
    // 1. Rate limit check: Ensure no more than 3 requests in the last 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count, error: countError } = await client.database
      .from('staff_otps')
      .select('*', { count: 'exact', head: true })
      .eq('staff_id', staffId)
      .gt('created_at', fifteenMinutesAgo);
    
    if (countError) throw countError;
    if ((count || 0) >= 3) {
      return { success: false, emailSent: false, error: 'Too many requests. Please try again later.' };
    }

    // 2. Generate random 6‑digit code
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    
    // 3. Hash it with bcrypt
    const saltRounds = 10;
    const hash = await bcrypt.hash(otp, saltRounds);
    
    // 4. Compute expiration (10 minutes from now)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    
    // 5. Insert into staff_otps table
    const { error: insertError } = await client.database
      .from('staff_otps')
      .insert([
        {
          id: generateId(),
          staff_id: staffId,
          otp_hash: hash,
          expires_at: expiresAt,
          used: false,
        },
      ]);
    if (insertError) throw insertError;

    // 6. Send email via emailService
    const { data: staffData, error: staffError } = await client.database
      .from('staff')
      .select('email, full_name, staff_id')
      .eq('id', staffId)
      .maybeSingle();
    if (staffError) throw staffError;
    if (!staffData) {
      return { success: false, emailSent: false, error: 'Staff not found.' };
    }

    const { sent, error: emailErr } = await sendOtpEmail({
      email: staffData.email,
      fullName: staffData.full_name || 'Staff Member',
      staffId: staffData.staff_id || staffId,
      otp,
      action: 'Account Verification',
    });

    if (!sent) {
      console.error('[generateOtp] Email not delivered:', emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error('generateOtp error', e);
    return { success: false, emailSent: false, error: e.message };
  }
}

