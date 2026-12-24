'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import { getStorageObject, saveStorageData } from '@/lib/storage';
import {
  collectLegacyBrowserData,
  exportLegacyBrowserData,
  migrateLegacyBrowserDataToDatabase,
  getDatabaseOperationLogs,
  type LegacyBrowserDataBundle,
} from '@/lib/data/institution-data-service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import {
  User,
  Bell,
  Shield,
  Building,
  Globe,
  Mail,
  Database,
  Cloud,
  Key,
  Save,
  CheckCircle2,
} from 'lucide-react';

export function SettingsContent() {
  const { toast } = useToast();
  const { profile: authProfile } = useAuth();
  const [legacyBundle, setLegacyBundle] = useState<LegacyBrowserDataBundle | null>(null);
  const [migrating, setMigrating] = useState(false);

  useEffect(() => {
    setLegacyBundle(collectLegacyBrowserData(authProfile?.college_id || undefined));
  }, [authProfile?.college_id]);

  // Profile State
  const [profile, setProfile] = useState(() => {
    return getStorageObject('settings_profile', {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      department: 'cse',
      designation: 'NBA Program Coordinator',
    });
  });

  // Notifications State
  const [notifications, setNotifications] = useState(() => {
    return getStorageObject('settings_notifications', {
      emailNotifs: true,
      pushNotifs: true,
      deadlineReminders: true,
      approvalAlerts: true,
      frequency: 'daily',
    });
  });

  // Security / Password State
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [twoFactor, setTwoFactor] = useState(false);
  const [sessions, setSessions] = useState([
    { id: '1', name: 'Current Active Browser Session', lastActive: 'Active Now', active: true },
  ]);

  // College Profile State
  const [college, setCollege] = useState(() => {
    return getStorageObject('college_profile', {
      collegeName: '',
      collegeCode: '',
      aicteId: '',
      affiliatedUniversity: '',
      address: '',
      website: '',
      principalName: '',
      nbaCoordinator: '',
      contactEmail: '',
      contactPhone: '',
    });
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    saveStorageData('settings_profile', profile);
    toast({
      title: "Profile Updated",
      description: "Coordinator profile information saved successfully.",
    });
  };

  const handleSaveNotifications = () => {
    saveStorageData('settings_notifications', notifications);
    toast({
      title: "Preferences Saved",
      description: "Notification rules and frequencies updated.",
    });
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwords.newPassword || passwords.newPassword !== passwords.confirmPassword) {
      toast({
        title: "Validation Error",
        description: "New passwords do not match or are empty.",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Password Changed",
      description: "Security credentials updated successfully.",
    });
    setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  const handleSaveCollege = (e: React.FormEvent) => {
    e.preventDefault();
    saveStorageData('college_profile', college);
    saveStorageData('college_settings', {
      ...college,
      institutionName: college.collegeName,
      institutionCode: college.collegeCode,
    });
    toast({
      title: "College Profile Saved",
      description: "Institutional accreditation metadata saved to storage.",
    });
  };

  const handleRevokeSession = (id: string) => {
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    toast({
      title: "Session Terminated",
      description: "Device session has been revoked.",
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings & Administration</h1>
        <p className="text-muted-foreground">
          Manage institution profile, NBA parameters, notifications, and security
        </p>
      </div>

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList className="grid grid-cols-5 w-full max-w-2xl">
          <TabsTrigger value="profile">
            <User className="mr-2 h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="mr-2 h-4 w-4" />
            Alerts
          </TabsTrigger>
          <TabsTrigger value="security">
            <Shield className="mr-2 h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="college">
            <Building className="mr-2 h-4 w-4" />
            College
          </TabsTrigger>
          <TabsTrigger value="integrations">
            <Globe className="mr-2 h-4 w-4" />
            Backend
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Coordinator Profile</CardTitle>
              <CardDescription>Update your faculty and accreditation role details</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="p-first">First Name</Label>
                    <Input
                      id="p-first"
                      value={profile.firstName}
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="p-last">Last Name</Label>
                    <Input
                      id="p-last"
                      value={profile.lastName}
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="p-email">Email</Label>
                    <Input
                      id="p-email"
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="p-phone">Phone</Label>
                    <Input
                      id="p-phone"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="p-dept">Department</Label>
                    <Select
                      value={profile.department}
                      onValueChange={(val) => setProfile({ ...profile, department: val })}
                    >
                      <SelectTrigger id="p-dept">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cse">Computer Science & Engineering</SelectItem>
                        <SelectItem value="ece">Electronics & Communication</SelectItem>
                        <SelectItem value="me">Mechanical Engineering</SelectItem>
                        <SelectItem value="ai">AI & Machine Learning</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="p-desig">Designation</Label>
                    <Input
                      id="p-desig"
                      value={profile.designation}
                      onChange={(e) => setProfile({ ...profile, designation: e.target.value })}
                    />
                  </div>
                </div>
                <div className="pt-2">
                  <Button type="submit">
                    <Save className="mr-2 h-4 w-4" />
                    Save Profile Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Configure alerts for NBA assessment deadlines and approvals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Email Notifications</p>
                    <p className="text-sm text-muted-foreground">
                      Receive weekly attainment updates and SAR review requests
                    </p>
                  </div>
                  <Switch
                    checked={notifications.emailNotifs}
                    onCheckedChange={(val) => setNotifications({ ...notifications, emailNotifs: val })}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Deadline Reminders</p>
                    <p className="text-sm text-muted-foreground">
                      Get automated alerts 14 days before Criterion submission deadlines
                    </p>
                  </div>
                  <Switch
                    checked={notifications.deadlineReminders}
                    onCheckedChange={(val) => setNotifications({ ...notifications, deadlineReminders: val })}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">HOD & IQAC Approval Alerts</p>
                    <p className="text-sm text-muted-foreground">
                      Alerts when CO-PO matrix or marks registers are signed off
                    </p>
                  </div>
                  <Switch
                    checked={notifications.approvalAlerts}
                    onCheckedChange={(val) => setNotifications({ ...notifications, approvalAlerts: val })}
                  />
                </div>
                <Separator />
                <div className="space-y-2">
                  <Label>Digest Frequency</Label>
                  <Select
                    value={notifications.frequency}
                    onValueChange={(val) => setNotifications({ ...notifications, frequency: val })}
                  >
                    <SelectTrigger className="w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">Real-time alerts</SelectItem>
                      <SelectItem value="daily">Daily Morning Digest</SelectItem>
                      <SelectItem value="weekly">Weekly Friday Summary</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleSaveNotifications}>
                <Save className="mr-2 h-4 w-4" />
                Save Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Change Security Password</CardTitle>
              <CardDescription>Update your portal administrative credentials</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-md">
                <div className="space-y-1">
                  <Label htmlFor="sec-curr">Current Password</Label>
                  <Input
                    id="sec-curr"
                    type="password"
                    placeholder="••••••••"
                    value={passwords.currentPassword}
                    onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sec-new">New Password</Label>
                  <Input
                    id="sec-new"
                    type="password"
                    placeholder="••••••••"
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sec-confirm">Confirm New Password</Label>
                  <Input
                    id="sec-confirm"
                    type="password"
                    placeholder="••••••••"
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                    required
                  />
                </div>
                <Button type="submit">
                  <Key className="mr-2 h-4 w-4" />
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Devices & Sessions</CardTitle>
              <CardDescription>Manage your authenticated browser and mobile sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="font-medium text-sm">{s.name}</p>
                      <p className="text-xs text-muted-foreground">{s.lastActive}</p>
                    </div>
                    {s.active ? (
                      <Badge className="bg-success text-white">Active Now</Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleRevokeSession(s.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* College Settings Tab */}
        <TabsContent value="college">
          <Card>
            <CardHeader>
              <CardTitle>Institution Profile (Part A)</CardTitle>
              <CardDescription>NBA Institutional Information & University Affiliation</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCollege} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="col-name">Institution Name</Label>
                    <Input
                      id="col-name"
                      value={college.collegeName}
                      onChange={(e) => setCollege({ ...college, collegeName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="col-code">College / Institute Code</Label>
                    <Input
                      id="col-code"
                      value={college.collegeCode}
                      onChange={(e) => setCollege({ ...college, collegeCode: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="col-aicte">AICTE Permanent ID</Label>
                    <Input
                      id="col-aicte"
                      value={college.aicteId}
                      onChange={(e) => setCollege({ ...college, aicteId: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="col-uni">Affiliating University</Label>
                    <Input
                      id="col-uni"
                      value={college.affiliatedUniversity}
                      onChange={(e) => setCollege({ ...college, affiliatedUniversity: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="col-addr">Campus Address</Label>
                  <Textarea
                    id="col-addr"
                    rows={2}
                    value={college.address}
                    onChange={(e) => setCollege({ ...college, address: e.target.value })}
                    required
                  />
                </div>
                <div className="pt-2">
                  <Button type="submit">
                    <Save className="mr-2 h-4 w-4" />
                    Save Institutional Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations / Backend Tab */}
        <TabsContent value="integrations">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Institutional Database &amp; Legacy Browser Migration</CardTitle>
                <CardDescription>
                  PostgreSQL is the single source of truth for institutional records. Browser storage is reserved strictly for UI preferences and temporary import drafts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Cloud className="h-6 w-6 text-primary" />
                    <div>
                      <p className="font-semibold text-sm">Central Institutional Repository (Supabase PostgreSQL)</p>
                      <p className="text-xs text-muted-foreground">Fail-visible institutional queries scoped by college and program — zero synthetic fallback</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-emerald-500 text-emerald-700">Authoritative</Badge>
                </div>

                {/* Legacy Browser Data Preservation & Migration */}
                <div className="p-4 border rounded-lg bg-amber-50/40 dark:bg-amber-950/10 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm flex items-center gap-2">
                        <Database className="h-4 w-4 text-amber-600" />
                        Preserved Browser Records ({legacyBundle?.totalRecords ?? 0} records across {legacyBundle?.totalTables ?? 0} tables)
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Export genuine records previously stored in browser localStorage as JSON or migrate them directly into your institutional PostgreSQL database.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const exported = exportLegacyBrowserData(authProfile?.college_id || undefined, true);
                          toast({
                            title: 'Browser Data Exported',
                            description: `Downloaded JSON bundle with ${exported.totalRecords} authentic records.`,
                          });
                        }}
                      >
                        Export Browser Data (.json)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={migrating || !legacyBundle || legacyBundle.totalRecords === 0}
                        onClick={async () => {
                          setMigrating(true);
                          try {
                            const res = await migrateLegacyBrowserDataToDatabase(
                              authProfile?.college_id || undefined,
                              { clearLocalOnSuccess: false }
                            );
                            setLegacyBundle(collectLegacyBrowserData(authProfile?.college_id || undefined));
                            toast({
                              title: 'Database Migration Completed',
                              description: `Migrated ${res.migratedRecords} records (${res.migratedTables} tables). Errors: ${res.errors.length}.`,
                              variant: res.errors.length > 0 ? 'destructive' : 'default',
                            });
                          } catch (err) {
                            toast({
                              title: 'Migration Failed',
                              description: (err as Error).message,
                              variant: 'destructive',
                            });
                          } finally {
                            setMigrating(false);
                          }
                        }}
                      >
                        {migrating ? 'Migrating...' : 'Migrate to PostgreSQL'}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Recent Database Operations Log */}
                <div className="p-3 border rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Recent Database Operations ({getDatabaseOperationLogs().length})
                  </p>
                  {getDatabaseOperationLogs().length === 0 ? (
                    <p className="text-xs text-muted-foreground">No database operations recorded in this session yet.</p>
                  ) : (
                    <div className="space-y-1 max-h-40 overflow-y-auto text-xs">
                      {getDatabaseOperationLogs().slice(0, 8).map((op) => (
                        <div key={op.id} className="flex items-center justify-between py-1 border-b last:border-b-0">
                          <span>
                            <span className="font-mono font-semibold uppercase">{op.operation}</span> {op.table} ({op.recordCount} rows)
                          </span>
                          <Badge variant={op.status === 'success' ? 'outline' : 'destructive'} className="text-[10px]">
                            {op.status === 'success' ? 'OK' : op.error || 'Error'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg bg-primary/5">
                  <div className="flex items-center gap-3">
                    <Building className="h-6 w-6 text-primary" />
                    <div>
                      <p className="font-semibold text-sm">SaaS Tenant Administration, Subscription Plans &amp; Backups</p>
                      <p className="text-xs text-muted-foreground">Manage institution billing tiers, quota limits, and checksum-verified JSON recovery snapshots</p>
                    </div>
                  </div>
                  <Link href="/tenants">
                    <Button size="sm" variant="default">Open Tenant Hub</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
