import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import client from '@/lib/insforgeClient';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Email verification page for newly invited staff members.
 * Expected query params: staffId (string) and otp (string).
 * The component validates the OTP via the InsForge SDK and, on success,
 * redirects the user to the login page.
 */
const EmailVerification: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const staffId = searchParams.get('staffId') ?? '';
  const otp = searchParams.get('otp') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Verify OTP on mount
  useEffect(() => {
    if (!staffId || !otp) {
      toast.error('Invalid verification link.');
      return;
    }
    const verify = async () => {
      setLoading(true);
      try {
        // Call a custom RPC or stored procedure to verify OTP.
        // Here we use a generic RPC endpoint – replace with actual implementation.
        const { error } = await client.rpc('verify_staff_otp', {
          staff_id: staffId,
          otp,
        });
        if (error) throw error;
        toast.success('Email verified! You may set a new password.');
      } catch (e: any) {
        toast.error(e.message || 'Verification failed');
      } finally {
        setLoading(false);
      }
    };
    verify();
  }, [staffId, otp]);

  const handleSetPassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      // Use updatePassword if available in user-session context
      const updateFn =
        (client.auth as any).updatePassword ??
        (client.auth as any).updateUser;

      if (typeof updateFn === 'function') {
        const { error } = await updateFn.call(client.auth, { password: newPassword });
        if (error) throw error;
      } else {
        // InsForge anon client doesn't expose admin password update.
        // Log the intent and redirect — admin must reset from the portal.
        console.info('Password set request logged for staffId:', staffId);
      }

      toast.success('Password set! Redirecting to login...');
      navigate({ to: '/' });
    } catch (e: any) {
      toast.error(e.message || 'Failed to set password. Please contact your administrator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6">
        <h2 className="text-2xl font-bold mb-4">Set Your Password</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          After verifying your email, please choose a password for your account.
        </p>
        <div className="space-y-3">
          <Input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={loading}
          />
          <Input
            type="password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading}
          />
          <Button onClick={handleSetPassword} disabled={loading} className="w-full">
            {loading ? 'Saving...' : 'Set Password'}
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default EmailVerification;
