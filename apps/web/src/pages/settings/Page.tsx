/**
 * Settings Page — user profile, MFA, notification preferences.
 */
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { User, ShieldCheck, Bell, Loader2 } from "lucide-react";

interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  tenantId: string;
  isVerified: boolean;
  mfaEnabled: boolean;
}

export function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<{
    secret: string;
    qrCode: string;
  } | null>(null);
  const { logout, mfaEnabled } = useAuth();

  useEffect(() => {
    api
      .get("/api/v1/auth/me")
      .then((res: any) => setProfile(res.data || res))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // TODO: Call update profile endpoint
      alert("Profile update — coming in next sprint");
    } catch (err: any) {
      setError(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleMfaSetup = async () => {
    try {
      const res = await api.post("/api/v1/auth/mfa/setup");
      setMfaSetup(res as any);
    } catch (err: any) {
      setError(err.message || "Failed to setup MFA");
    }
  };

  const handleMfaEnable = async (code: string) => {
    try {
      await api.post("/api/v1/auth/mfa/enable", { totpCode: code });
      setMfaSetup(null);
      setError("");
      // Refresh profile
      const res = await api.get("/api/v1/auth/me");
      setProfile((res as any).data || res);
    } catch (err: any) {
      setError(err.message || "MFA enable failed");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <Alert variant="error">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-gray-500">
          Manage your profile, security, and notification preferences
        </p>
      </div>

      {/* Profile card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" /> Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  defaultValue={profile?.firstName}
                  disabled
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  defaultValue={profile?.lastName}
                  disabled
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                defaultValue={profile?.email}
                disabled
              />
              <p className="text-xs text-gray-500">
                Email cannot be changed from this screen
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">
                {profile?.isVerified ? "Verified" : "Unverified"}
              </span>
              {profile?.isVerified ? (
                <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                  Verified
                </span>
              ) : (
                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded">
                  Unverified
                </span>
              )}
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Security / MFA card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Security &amp; MFA
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium">Two-Factor Authentication</h3>
              <p className="text-xs text-gray-500">
                Add an extra layer of security to your account
              </p>
            </div>
            <Badge
              variant={mfaEnabled ? "success" : "outline"}
              className="text-xs"
            >
              {mfaEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>

          {!mfaEnabled && (
            <div className="pt-4">
              <Button
                onClick={handleMfaSetup}
                variant="outline"
                disabled={mfaSetup !== null}
              >
                {mfaSetup ? "Setup Complete — Verify" : "Setup MFA"}
              </Button>
            </div>
          )}

          {mfaSetup && (
            <div className="bg-amber-50 p-4 rounded-lg space-y-3">
              <div className="flex items-center justify-center">
                <img
                  src={mfaSetup.qrCode}
                  alt="MFA QR Code"
                  className="w-32 h-32"
                />
              </div>
              <div className="bg-white p-3 rounded border border-amber-200 font-mono text-sm text-amber-900 break-all">
                {mfaSetup.secret}
              </div>
              <p className="text-xs text-amber-700">
                Scan the QR code with your authenticator app, then enter the
                6-digit code below to enable MFA.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = (e.target as HTMLFormElement).elements.namedItem(
                    "code",
                  ) as HTMLInputElement;
                  handleMfaEnable(code.value);
                }}
                className="space-y-2"
              >
                <Input
                  name="code"
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  className="w-full"
                />
                <Button type="submit" className="w-full">
                  Enable MFA
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notifications card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" /> Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            Configure how you receive notifications for tickets, changes, and
            alerts.
          </p>
          <div className="text-xs text-gray-500">
            Notification preferences — coming in next sprint
          </div>
        </CardContent>
      </Card>

      {/* Sign out */}
      <Button variant="destructive" onClick={logout} className="w-full">
        Sign out
      </Button>
    </div>
  );
}
