import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';
import { NBASARDocument } from '@/components/nba-sar-document';

const mockUseAuth = vi.fn();

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe('React Component Tests (Testing Library)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('CriterionApprovalPanel restricts submit/approve buttons according to RBAC role', async () => {
    mockUseAuth.mockReturnValue({
      profile: {
        id: 'u-auditor',
        email: 'auditor@college.edu.in',
        full_name: 'External Auditor',
        role: 'auditor',
        college_id: 'inst-ui-test',
      },
      user: { id: 'u-auditor', email: 'auditor@college.edu.in' },
    });

    const { rerender } = render(
      <CriterionApprovalPanel
        criterionNo={1}
        criterionTitle="Outcome-Based Curriculum"
        currentScore={80}
        maxMarks={120}
      />
    );

    expect(await screen.findByText(/C1 Sign-Off/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit for Verification/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve C1/i })).not.toBeInTheDocument();

    mockUseAuth.mockReturnValue({
      profile: {
        id: 'u-coord',
        email: 'coord@college.edu.in',
        full_name: 'NBA Coordinator',
        role: 'nba_coordinator',
        college_id: 'inst-ui-test',
      },
      user: { id: 'u-coord', email: 'coord@college.edu.in' },
    });

    rerender(
      <CriterionApprovalPanel
        criterionNo={1}
        criterionTitle="Outcome-Based Curriculum"
        currentScore={80}
        maxMarks={120}
      />
    );

    expect(await screen.findByRole('button', { name: /Submit for Verification/i })).toBeInTheDocument();
  });

  it('CriterionWorkflowHub renders all 8 accreditation workflow steps', async () => {
    mockUseAuth.mockReturnValue({
      profile: {
        id: 'u-hod',
        email: 'hod@college.edu.in',
        full_name: 'Dr. HOD CSE',
        role: 'department_hod',
        college_id: 'inst-ui-test',
      },
      user: { id: 'u-hod', email: 'hod@college.edu.in' },
    });

    render(
      <CriterionWorkflowHub
        criterionNo={8}
        criterionTitle="Continuous Improvement"
        totalScore={0}
        maxMarks={80}
        subCriteriaSummary={[{ code: '8.1', title: 'PO/PSO Gap Closure', earned: 0, max: 30 }]}
        records={[]}
        recordColumns={[{ key: 'title', label: 'Title' }]}
        importFields={[{ key: 'title', label: 'Title', required: true, example: 'Audit Closure' }]}
      />
    );

    expect(await screen.findByText(/Criterion 8 Lifecycle Workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Data Entry/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Excel \/ CSV Import/i)).toBeInTheDocument();
    expect(screen.getByText(/4\. Evidence Upload/i)).toBeInTheDocument();
    expect(screen.getByText(/7\. Criterion Report/i)).toBeInTheDocument();
    expect(screen.getByText(/8\. Audit History/i)).toBeInTheDocument();
  });

  it('NBASARDocument displays the 9-criterion GAPC V4.0 scorecard with zero C10 rows', async () => {
    mockUseAuth.mockReturnValue({
      profile: {
        id: 'u-coord',
        email: 'coord@college.edu.in',
        full_name: 'NBA Coordinator',
        role: 'nba_coordinator',
        college_id: 'inst-ui-empty',
      },
      user: { id: 'u-coord', email: 'coord@college.edu.in' },
    });

    render(<NBASARDocument />);

    expect(await screen.findByText(/SELF ASSESSMENT REPORT \(SAR\) - TIER II/i)).toBeInTheDocument();
    for (let i = 1; i <= 9; i++) {
      expect(screen.getByText(`Criterion ${i}`)).toBeInTheDocument();
    }
    expect(screen.queryByText('Criterion 10')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Complete SAR \(\.docx\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download PDF \(\.pdf\)/i })).toBeInTheDocument();
  });
});
