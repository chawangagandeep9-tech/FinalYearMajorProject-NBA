import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateGroundedSARDraft } from '@/lib/ai/ai-service';
import type { GroundedSARContextPayload } from '@/lib/ai/sar-prompts';
import type { NBACriterionCode } from '@/lib/faculty-types';
import { isSupabaseConfigured } from '@/lib/storage';
import { checkRateLimit } from '@/lib/server/rate-limit';
import {
  getVerifiedServerContext,
  loadServerInstitutionSnapshot,
} from '@/lib/server/supabase-server';

const CriterionReadinessSchema = z.object({
  code: z.enum(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9']),
  title: z.string().max(200),
  earnedMarks: z.number().min(0).max(1000),
  maxMarks: z.number().min(0).max(1000),
  scorePercent: z.number().min(0).max(100),
  approvalStatus: z.string().max(64),
  evidenceCount: z.number().int().min(0),
  verifiedEvidenceCount: z.number().int().min(0),
  blockers: z.array(z.string().max(500)).max(50),
});

const ValidationIssueSchema = z.object({
  severity: z.string().max(32),
  scope: z.string().max(64),
  title: z.string().max(240),
  detail: z.string().max(1000),
  remediation: z.string().max(1000),
});

const RequestSchema = z.object({
  targetCriterion: z
    .enum(['all', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'])
    .default('all'),
  userInstruction: z.string().max(2000).optional(),
  context: z.object({
    institutionName: z.string().max(240),
    institutionCode: z.string().max(80),
    programName: z.string().max(240),
    departmentName: z.string().max(240),
    academicYear: z.string().max(32),
    totalEarned: z.number().min(0).max(1000),
    totalMax: z.number().min(0).max(1000),
    percentage: z.number().min(0).max(100),
    readinessEstimate: z.string().max(160),
    approvedCriteriaCount: z.number().int().min(0).max(9),
    overallReadinessPercent: z.number().min(0).max(100),
    facultySummary: z.object({
      totalFaculty: z.number().int().min(0),
      activeFaculty: z.number().int().min(0),
      professors: z.number().int().min(0),
      associateProfessors: z.number().int().min(0),
      assistantProfessors: z.number().int().min(0),
      phdHolders: z.number().int().min(0),
      verifiedEvidenceEligibleCount: z.number().int().min(0),
    }),
    centralOverview: z.object({
      studentCount: z.number().int().min(0),
      placedStudentsCount: z.number().int().min(0),
      courseCount: z.number().int().min(0),
      coDefinedCoursesCount: z.number().int().min(0),
      mappedCoursesCount: z.number().int().min(0),
      evidenceCount: z.number().int().min(0),
      verifiedEvidenceCount: z.number().int().min(0),
    }),
    criteriaReadiness: z.array(CriterionReadinessSchema).max(9),
    validationIssues: z.array(ValidationIssueSchema).max(100),
    evidenceTitlesByCriterion: z.record(z.array(z.string().max(300)).max(100)),
  }),
});

export async function POST(req: NextRequest) {
  try {
    let rateKey = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    let verifiedContext: GroundedSARContextPayload | null = null;
    let serverVerified = false;

    if (isSupabaseConfigured()) {
      const authCtx = await getVerifiedServerContext();
      if (!authCtx) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      rateKey = `sar-draft:${authCtx.userId}`;
      const rate = checkRateLimit(rateKey, { windowMs: 60_000, maxRequests: 15 });
      if (!rate.allowed) {
        return NextResponse.json(
          { error: 'Rate limit exceeded. Please retry shortly.' },
          { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
        );
      }

      const body = await req.json();
      const parsed = RequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid SAR drafting request payload.', details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      // Cross-check mutable headline counts against authoritative PostgreSQL state
      const snapshot = await loadServerInstitutionSnapshot(
        authCtx,
        parsed.data.context.academicYear
      );
      verifiedContext = { ...(parsed.data.context as GroundedSARContextPayload) };
      if (snapshot) {
        verifiedContext.approvedCriteriaCount = snapshot.approvedCriteriaCount;
        verifiedContext.facultySummary = {
          ...verifiedContext.facultySummary,
          totalFaculty: snapshot.facultyCount,
          activeFaculty: snapshot.activeFacultyCount,
        };
        verifiedContext.centralOverview = {
          ...verifiedContext.centralOverview,
          evidenceCount: snapshot.evidenceCount,
          verifiedEvidenceCount: snapshot.verifiedEvidenceCount,
        };
        serverVerified = true;
      }

      const result = await generateGroundedSARDraft({
        context: verifiedContext,
        targetCriterion: parsed.data.targetCriterion as NBACriterionCode | 'all',
        userInstruction: parsed.data.userInstruction,
      });

      return NextResponse.json({ ...result, serverVerified }, { status: 200 });
    }

    const rate = checkRateLimit(`sar-draft:${rateKey}`, { windowMs: 60_000, maxRequests: 15 });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please retry shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid SAR drafting request payload.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await generateGroundedSARDraft({
      context: parsed.data.context as GroundedSARContextPayload,
      targetCriterion: parsed.data.targetCriterion as NBACriterionCode | 'all',
      userInstruction: parsed.data.userInstruction,
    });

    return NextResponse.json({ ...result, serverVerified }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'SAR draft service error.' },
      { status: 500 }
    );
  }
}
