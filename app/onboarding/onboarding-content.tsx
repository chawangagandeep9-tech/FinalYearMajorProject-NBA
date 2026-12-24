// @ts-nocheck
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  Upload,
  Plus,
  Building2,
  GraduationCap,
  Users,
  BookOpen,
  Award,
  FlaskConical,
  FileCheck,
  ShieldAlert,
  Sparkles,
  Info,
} from 'lucide-react';
import { checkOnboardingProgress } from '@/lib/storage';
import { useAuth } from '@/lib/auth-context';
import { onboardInstitutionTenant, SubscriptionTier } from '@/lib/saas-tenant-service';
import { upsertAcademicYear } from '@/lib/academic-year-master';

export function OnboardingContent() {
  const { profile } = useAuth();
  const [progressData, setProgressData] = useState(() => checkOnboardingProgress());
  const [instName, setInstName] = useState('');
  const [instCode, setInstCode] = useState('');
  const [aicteId, setAicteId] = useState('');
  const [university, setUniversity] = useState('VTU Belagavi');
  const [programName, setProgramName] = useState('B.E. Computer Science & Engineering');
  const [planTier, setPlanTier] = useState<SubscriptionTier>('professional');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionSuccess, setProvisionSuccess] = useState<string | null>(null);

  useEffect(() => {
    setProgressData(checkOnboardingProgress());
  }, []);

  const handleQuickProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName.trim() || !instCode.trim()) return;
    setProvisioning(true);
    setProvisionSuccess(null);
    try {
      const res = await onboardInstitutionTenant(
        {
          id: profile?.college_id || undefined,
          name: instName,
          code: instCode,
          aicte_id: aicteId,
          affiliated_university: university,
          program_name: programName,
          plan_tier: planTier,
          activateImmediately: true,
        },
        profile?.role || 'college_admin'
      );
      if (res.success && res.tenant) {
        await upsertAcademicYear(
          { academic_year: '2025-26', nba_label: 'CAY', is_active: true, is_locked: false },
          res.tenant.id
        );
        setProvisionSuccess(`Workspace initialized for ${res.tenant.name} (${res.tenant.code}) on ${planTier} plan.`);
        setProgressData(checkOnboardingProgress());
      }
    } finally {
      setProvisioning(false);
    }
  };

  const { steps, completedCount, totalSteps, percentage, isComplete } = progressData;

  const stepIcons = [
    Building2,      // 1. Institution
    Building2,      // 2. Departments
    Award,          // 3. Programs
    FileCheck,      // 4. Framework / Cycle
    Clock,          // 5. Academic Years
    Users,          // 6. Faculty
    GraduationCap,  // 7. Students
    BookOpen,       // 8. Courses
    Award,          // 9. Assessments / COs
    FlaskConical,   // 10. Evidence Documents
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="border-b pb-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Institutional Onboarding & Setup
              </h1>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
                10-Step Guide
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Configure your institutional workspace with authentic records before beginning NBA criterion evaluation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/import">
              <Button variant="outline" size="sm">
                <Upload className="h-4 w-4 mr-2" />
                Bulk Import Datasets
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="default" size="sm">
                Go to Dashboard
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 p-4 rounded-xl border bg-card shadow-sm space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">
              Institutional Setup Progress: <span className="font-bold">{completedCount} of {totalSteps} Steps Complete</span>
            </span>
            <span className="font-bold text-primary">{percentage}%</span>
          </div>
          <Progress value={percentage} className="h-2.5" />
          <div className="text-xs text-muted-foreground">
            {isComplete
              ? 'All 10 fundamental onboarding modules contain authentic institutional records!'
              : 'Complete all steps below to calculate live NBA readiness without missing data penalties.'}
          </div>
        </div>
      </div>

      <Alert className="bg-amber-500/10 border-amber-500/20 text-amber-800 dark:text-amber-200">
        <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        <AlertTitle className="text-xs font-semibold">Strict Real-Data Mandate</AlertTitle>
        <AlertDescription className="text-xs">
          This portal does not use demo institutions, hardcoded records, or simulated calculations. Every criterion score
          is calculated live from your actual uploaded data. Enter or import your college files below.
        </AlertDescription>
      </Alert>

      {/* Quick SaaS Institution Provisioning Wizard */}
      <Card className="border-primary/20 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            Step 1: Initialize Institution Workspace &amp; Subscription Plan
          </CardTitle>
          <CardDescription className="text-xs">
            Sets Part A Institutional Profile, activates the CAY Academic Year (2025-26), and assigns your SaaS subscription tier.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleQuickProvision} className="grid gap-3 md:grid-cols-3 text-xs">
            <input
              type="text"
              required
              value={instName}
              onChange={(e) => setInstName(e.target.value)}
              placeholder="Institution Name *"
              className="px-3 py-2 border rounded-md bg-background"
            />
            <input
              type="text"
              required
              value={instCode}
              onChange={(e) => setInstCode(e.target.value)}
              placeholder="Institution Code (e.g. SIT-01) *"
              className="px-3 py-2 border rounded-md bg-background"
            />
            <input
              type="text"
              value={aicteId}
              onChange={(e) => setAicteId(e.target.value)}
              placeholder="AICTE Permanent ID"
              className="px-3 py-2 border rounded-md bg-background"
            />
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="Affiliating University"
              className="px-3 py-2 border rounded-md bg-background"
            />
            <input
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="Program Name"
              className="px-3 py-2 border rounded-md bg-background"
            />
            <div className="flex gap-2">
              <select
                value={planTier}
                onChange={(e) => setPlanTier(e.target.value as SubscriptionTier)}
                className="flex-1 px-2.5 py-2 border rounded-md bg-background"
              >
                <option value="starter">Starter Plan</option>
                <option value="professional">Pro Plan</option>
                <option value="enterprise">Enterprise Plan</option>
              </select>
              <Button type="submit" size="sm" disabled={provisioning}>
                {provisioning ? 'Saving...' : 'Initialize'}
              </Button>
            </div>
          </form>
          {provisionSuccess && (
            <p className="text-xs text-emerald-700 mt-2 font-medium">{provisionSuccess}</p>
          )}
        </CardContent>
      </Card>

      {/* 10 Step Cards */}
      <div className="space-y-3">
        {steps.map((step, idx) => {
          const Icon = stepIcons[idx] || CheckCircle2;
          return (
            <Card
              key={step.id}
              className={`transition-all border shadow-sm ${
                step.completed
                  ? 'border-emerald-500/30 bg-emerald-500/[0.02]'
                  : 'border-border bg-card'
              }`}
            >
              <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                      step.completed
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {step.completed ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-muted-foreground">
                        Step {idx + 1}
                      </span>
                      <h3 className="font-semibold text-sm text-foreground">{step.title}</h3>
                      {step.completed ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px]">
                          ✓ Verified Active
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          Setup Required
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                    <div className="text-[11px] font-medium text-foreground/80 mt-1.5 flex items-center gap-1.5">
                      <span className="text-muted-foreground">Status:</span>
                      <span className={step.completed ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                        {step.note}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                  {step.importEntityType && (
                    <Link href={`/import`}>
                      <Button variant="outline" size="sm" className="h-8 text-xs">
                        <Upload className="h-3.5 w-3.5 mr-1.5" />
                        Bulk Import
                      </Button>
                    </Link>
                  )}
                  <Link href={step.route}>
                    <Button variant={step.completed ? 'outline' : 'default'} size="sm" className="h-8 text-xs">
                      {step.completed ? 'Manage' : 'Configure'}
                      <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
