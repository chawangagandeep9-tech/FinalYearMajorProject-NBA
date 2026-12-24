/**
 * Server-Side Grounded AI Service
 * Calls live LLM providers exclusively via server-side environment credentials
 * (GEMINI_API_KEY or OPENAI_API_KEY) and transparently falls back to deterministic
 * evidence-grounded synthesis when no server API key is configured.
 * Zero timeouts, zero fabricated institutional data, zero browser secret keys.
 */

import {
  buildReadinessAnalysisPrompt,
  buildSARDraftPrompt,
  STRICT_GROUNDING_SYSTEM_PROMPT,
  type GroundedSARContextPayload,
} from './sar-prompts';
import type { NBACriterionCode } from '../faculty-types';

export type AIProviderType = 'gemini' | 'openai' | 'deterministic_grounded_engine';

export interface AIDraftResponse {
  title: string;
  markdown: string;
  wordCount: number;
  provider: AIProviderType;
  isLiveLLM: boolean;
  missingDataWarnings: string[];
  groundedFactsUsed: {
    totalEarned: number;
    totalMax: number;
    facultyCount: number;
    verifiedEvidenceCount: number;
    approvedCriteriaCount: number;
  };
  generatedAt: string;
  providerNotice?: string;
}

export interface AIReadinessResponse {
  answer: string;
  readinessPercent: number;
  predictedBand: string;
  gapsIdentified: string[];
  recommendations: string[];
  provider: AIProviderType;
  isLiveLLM: boolean;
  generatedAt: string;
  providerNotice?: string;
}

export function countWords(text: string): number {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function hasServerAICredentials(): { configured: boolean; provider: AIProviderType } {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10) {
    return { configured: true, provider: 'gemini' };
  }
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 10) {
    return { configured: true, provider: 'openai' };
  }
  return { configured: false, provider: 'deterministic_grounded_engine' };
}

async function invokeServerLLM(
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; provider: AIProviderType } | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && geminiKey.length > 10) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === 'string' && text.trim().length > 0) {
        return { text: text.trim(), provider: 'gemini' };
      }
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey && openaiKey.length > 10) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim().length > 0) {
        return { text: text.trim(), provider: 'openai' };
      }
    }
  }

  return null;
}

function collectMissingWarnings(ctx: GroundedSARContextPayload, target: NBACriterionCode | 'all'): string[] {
  const warnings: string[] = [];
  if (ctx.facultySummary.totalFaculty === 0) {
    warnings.push('Central Faculty Master (Table 5A) has 0 saved faculty records.');
  } else if (ctx.facultySummary.verifiedEvidenceEligibleCount < ctx.facultySummary.activeFaculty) {
    warnings.push(
      `${ctx.facultySummary.activeFaculty - ctx.facultySummary.verifiedEvidenceEligibleCount} faculty profile(s) are pending HOD verification or institutional approval.`
    );
  }
  if (ctx.centralOverview.studentCount === 0) {
    warnings.push('Student Master has 0 saved records.');
  }
  if (ctx.centralOverview.courseCount === 0) {
    warnings.push('Course Master has 0 saved curriculum courses.');
  }

  const scopedCriteria =
    target === 'all'
      ? ctx.criteriaReadiness
      : ctx.criteriaReadiness.filter((c) => c.code === target);

  for (const c of scopedCriteria) {
    for (const blocker of c.blockers) {
      warnings.push(`${c.code}: ${blocker}`);
    }
  }
  return warnings;
}

function buildDeterministicSARDraft(
  ctx: GroundedSARContextPayload,
  target: NBACriterionCode | 'all',
  userInstruction?: string
): { title: string; markdown: string } {
  const sectionsToDraft =
    target === 'all'
      ? ctx.criteriaReadiness
      : ctx.criteriaReadiness.filter((c) => c.code === target);

  const lines: string[] = [
    `# NBA GAPC V4.0 Self-Assessment Report — ${ctx.institutionName}`,
    `**Program:** ${ctx.programName} | **Department:** ${ctx.departmentName} | **Assessment Year:** ${ctx.academicYear}`,
    `**Composite Readiness:** ${ctx.totalEarned} / ${ctx.totalMax} (${ctx.percentage}%) — ${ctx.readinessEstimate}`,
    `**Criteria Formally Approved:** ${ctx.approvedCriteriaCount} / 9 | **Verified Evidence:** ${ctx.centralOverview.verifiedEvidenceCount} / ${ctx.centralOverview.evidenceCount}`,
    userInstruction?.trim() ? `**Drafting Scope Focus:** ${userInstruction.trim()}` : '',
    '',
    '## Institutional Data Basis (Verified Central Masters)',
    `- **Faculty Master (Table 5A):** ${ctx.facultySummary.activeFaculty} active faculty (${ctx.facultySummary.professors} Professors, ${ctx.facultySummary.associateProfessors} Associate Professors, ${ctx.facultySummary.assistantProfessors} Assistant Professors, ${ctx.facultySummary.phdHolders} Ph.D. holders). HOD-verified & approved profiles: ${ctx.facultySummary.verifiedEvidenceEligibleCount}/${ctx.facultySummary.activeFaculty}.`,
    `- **Student & Course Masters:** ${ctx.centralOverview.studentCount} enrolled students (${ctx.centralOverview.placedStudentsCount} placed); ${ctx.centralOverview.courseCount} curriculum courses (${ctx.centralOverview.coDefinedCoursesCount} CO-defined, ${ctx.centralOverview.mappedCoursesCount} CO-PO mapped).`,
    '',
  ];

  for (const c of sectionsToDraft) {
    const evTitles = ctx.evidenceTitlesByCriterion[c.code] || [];
    lines.push(`## ${c.code}: ${c.title} (${c.earnedMarks} / ${c.maxMarks} Marks — ${c.scorePercent}%)`);
    lines.push(`- **Sign-Off Status:** ${c.approvalStatus.toUpperCase()}`);
    lines.push(`- **Supporting Evidence:** ${c.verifiedEvidenceCount} verified out of ${c.evidenceCount} uploaded document(s).`);
    if (evTitles.length > 0) {
      lines.push(`- **Cited Institutional Evidence:** ${evTitles.slice(0, 6).join('; ')}`);
    } else {
      lines.push('- **Cited Institutional Evidence:** [MISSING EVIDENCE] No supporting proof uploaded for this criterion yet.');
    }
    if (c.blockers.length > 0) {
      lines.push(`- **Gaps & Remediation Needed:** ${c.blockers.join(' ')}`);
    } else {
      lines.push('- **Status Assessment:** Criterion records, supporting evidence, and approvals are complete.');
    }
    lines.push('');
  }

  lines.push('> Note: Grounded strictly in verified institutional records saved in AccrediSaaS. Self-assessment readiness estimates require formal external peer-team evaluation.');

  const title =
    target === 'all'
      ? `Complete Grounded SAR (${ctx.academicYear})`
      : `${target} Grounded SAR Section (${ctx.academicYear})`;

  return {
    title,
    markdown: lines.filter((l) => l !== undefined).join('\n'),
  };
}

export async function generateGroundedSARDraft(params: {
  context: GroundedSARContextPayload;
  targetCriterion: NBACriterionCode | 'all';
  userInstruction?: string;
}): Promise<AIDraftResponse> {
  const missingDataWarnings = collectMissingWarnings(params.context, params.targetCriterion);
  const prompt = buildSARDraftPrompt(params);
  const title =
    params.targetCriterion === 'all'
      ? `Complete NBA SAR (${params.context.academicYear})`
      : `${params.targetCriterion} SAR Section (${params.context.academicYear})`;

  try {
    const llmResult = await invokeServerLLM(STRICT_GROUNDING_SYSTEM_PROMPT, prompt);
    if (llmResult) {
      return {
        title,
        markdown: llmResult.text,
        wordCount: countWords(llmResult.text),
        provider: llmResult.provider,
        isLiveLLM: true,
        missingDataWarnings,
        groundedFactsUsed: {
          totalEarned: params.context.totalEarned,
          totalMax: params.context.totalMax,
          facultyCount: params.context.facultySummary.totalFaculty,
          verifiedEvidenceCount: params.context.centralOverview.verifiedEvidenceCount,
          approvedCriteriaCount: params.context.approvedCriteriaCount,
        },
        generatedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Live LLM request failed, falling back cleanly to deterministic grounded engine:', err);
  }

  const deterministic = buildDeterministicSARDraft(
    params.context,
    params.targetCriterion,
    params.userInstruction
  );

  return {
    title: deterministic.title,
    markdown: deterministic.markdown,
    wordCount: countWords(deterministic.markdown),
    provider: 'deterministic_grounded_engine',
    isLiveLLM: false,
    missingDataWarnings,
    groundedFactsUsed: {
      totalEarned: params.context.totalEarned,
      totalMax: params.context.totalMax,
      facultyCount: params.context.facultySummary.totalFaculty,
      verifiedEvidenceCount: params.context.centralOverview.verifiedEvidenceCount,
      approvedCriteriaCount: params.context.approvedCriteriaCount,
    },
    generatedAt: new Date().toISOString(),
    providerNotice:
      'Set server-side GEMINI_API_KEY or OPENAI_API_KEY to enable neural LLM drafting. Synthesized deterministically from verified institutional metrics without fabricating data.',
  };
}

export async function analyzeInstitutionalReadiness(params: {
  context: GroundedSARContextPayload;
  question: string;
}): Promise<AIReadinessResponse> {
  const ctx = params.context;
  const gapsIdentified = ctx.validationIssues.slice(0, 8).map((i) => `[${i.scope}] ${i.title}`);
  const recommendations = ctx.validationIssues.slice(0, 6).map((i) => i.remediation);

  try {
    const prompt = buildReadinessAnalysisPrompt(params);
    const llmResult = await invokeServerLLM(STRICT_GROUNDING_SYSTEM_PROMPT, prompt);
    if (llmResult) {
      return {
        answer: llmResult.text,
        readinessPercent: ctx.overallReadinessPercent,
        predictedBand: ctx.readinessEstimate,
        gapsIdentified,
        recommendations,
        provider: llmResult.provider,
        isLiveLLM: true,
        generatedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Live LLM readiness analysis failed, using grounded engine:', err);
  }

  const q = params.question.toLowerCase();
  let answer = '';

  if (q.includes('gap') || q.includes('missing') || q.includes('blocker') || q.includes('improve')) {
    answer =
      gapsIdentified.length === 0
        ? `Zero critical gaps remain for **${ctx.institutionName}** (${ctx.academicYear}). Score: **${ctx.totalEarned}/${ctx.totalMax}**, Approved Criteria: **${ctx.approvedCriteriaCount}/9**.`
        : `**Verified Gap & Remediation Analysis (${ctx.institutionName} • ${ctx.academicYear})**\n\n` +
          ctx.validationIssues
            .slice(0, 6)
            .map((iss, i) => `${i + 1}. **[${iss.severity.toUpperCase()}][${iss.scope}] ${iss.title}** — ${iss.detail}\n   _Action:_ ${iss.remediation}`)
            .join('\n\n');
  } else if (q.includes('faculty') || q.includes('student') || q.includes('master')) {
    answer =
      `**Verified Central Masters (${ctx.academicYear})**\n` +
      `- **Faculty Master (Table 5A):** ${ctx.facultySummary.activeFaculty} active (${ctx.facultySummary.phdHolders} Ph.D.), ${ctx.facultySummary.verifiedEvidenceEligibleCount} HOD-verified & approved.\n` +
      `- **Student Master:** ${ctx.centralOverview.studentCount} students (${ctx.centralOverview.placedStudentsCount} placed).\n` +
      `- **Course Master:** ${ctx.centralOverview.courseCount} courses (${ctx.centralOverview.coDefinedCoursesCount} CO-defined, ${ctx.centralOverview.mappedCoursesCount} mapped).\n` +
      `- **Evidence Vault:** ${ctx.centralOverview.verifiedEvidenceCount}/${ctx.centralOverview.evidenceCount} verified documents.`;
  } else {
    answer =
      `**NBA Tier-II (GAPC V4.0) Grounded Readiness Report (${ctx.institutionName} • ${ctx.academicYear})**\n` +
      `- **Composite Score:** ${ctx.totalEarned} / ${ctx.totalMax} (${ctx.percentage}%)\n` +
      `- **Estimated Readiness Band:** ${ctx.readinessEstimate}\n` +
      `- **Overall Weighted Readiness Index:** ${ctx.overallReadinessPercent}% (${ctx.approvedCriteriaCount}/9 criteria formally approved)\n` +
      `- **Verified Evidence:** ${ctx.centralOverview.verifiedEvidenceCount} / ${ctx.centralOverview.evidenceCount}\n\n` +
      (gapsIdentified.length > 0
        ? `**Top Priority Remediation Actions:**\n${recommendations.slice(0, 4).map((r, i) => `${i + 1}. ${r}`).join('\n')}`
        : 'All validation rules and criterion approvals are satisfied.');
  }

  return {
    answer,
    readinessPercent: ctx.overallReadinessPercent,
    predictedBand: ctx.readinessEstimate,
    gapsIdentified,
    recommendations,
    provider: 'deterministic_grounded_engine',
    isLiveLLM: false,
    generatedAt: new Date().toISOString(),
    providerNotice:
      'Running grounded deterministic analyzer (set GEMINI_API_KEY or OPENAI_API_KEY on server for live LLM responses).',
  };
}
