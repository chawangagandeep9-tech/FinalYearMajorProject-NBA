// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest';
import {
  GAPC_V4_TIER_II,
  GAPC_V4_TIER_II_CONFIG,
  getFrameworkCriteria,
  isValidNBACriterionCode,
} from '@/lib/framework/gapc-v4-tier2';
import {
  NBA_MAX_MARKS,
  NBA_TOTAL_MAX_MARKS,
  aggregateNBAScore,
  calculateCadreProportion,
  calculateFQI,
  calculatePlacementIndex,
  calculateSFR,
} from '@/lib/nba-math-engine';
import { computeC1Score, computeC2Score, computeC3Score } from '@/lib/c1-c2-c3-data';
import { computeC8Score, computeC9Score } from '@/lib/c8-c9-data';
import { getFacultyMasterRecords } from '@/lib/faculty-service';
import { getUnifiedEvidenceRepository } from '@/lib/evidence-repository';
import { collectVerifiedSARData } from '@/lib/sar/sar-data-collector';
import { validateSARDataset } from '@/lib/sar/sar-validation';

describe('GAPC V4.0 Tier-II Framework, Scoring Bounds & Empty Database Behavior', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Scenario 5: Empty database displays zero records and zero fabricated marks', async () => {
    const fac = await getFacultyMasterRecords({ collegeId: 'empty-institution-zero' });
    expect(fac).toHaveLength(0);

    const evidence = await getUnifiedEvidenceRepository({}, 'empty-institution-zero');
    expect(evidence).toHaveLength(0);

    const c1 = computeC1Score([], 0);
    const c2 = computeC2Score([]);
    const c3 = computeC3Score([]);
    const c8 = computeC8Score([]);
    const c9 = computeC9Score([]);
    expect(c1.totalScore).toBe(0);
    expect(c2.totalScore).toBe(0);
    expect(c3.totalScore).toBe(0);
    expect(c8.totalScore).toBe(0);
    expect(c9.totalScore).toBe(0);

    const sar = await collectVerifiedSARData({ collegeId: 'empty-institution-zero' });
    expect(sar.aggregate.totalEarned).toBe(0);
    expect(sar.facultySummary.totalFaculty).toBe(0);
    expect(sar.evidenceItems).toHaveLength(0);
  });

  it('Scenario 6: C1–C9 marks never exceed their configured maximums', () => {
    const sfr = calculateSFR({
      totalStudentsS: 60,
      regularFacultyF: 100,
      professorsOfPracticePoP: 50,
      womenPoP: 10,
    });
    expect(sfr.marks).toBeLessThanOrEqual(30);

    const fqi = calculateFQI(400, 100, 0);
    expect(fqi.marks).toBeLessThanOrEqual(25);

    const cadre = calculateCadreProportion(400, 50, 50, 50);
    expect(cadre.marks).toBeLessThanOrEqual(25);

    const placement = calculatePlacementIndex([
      { finalYearStrengthFS: 100, placedX: 250, higherStudiesY: 50, entrepreneurshipZ: 20 },
    ]);
    expect(placement.marks).toBeLessThanOrEqual(30);

    // Oversized criterion scores passed into aggregateNBAScore must be clamped to configured max
    const overflow = aggregateNBAScore({
      c1_curriculum: 999,
      c2_teaching_learning: 999,
      c3_assessment_attainment: 999,
      c4_student_performance: 999,
      c5_faculty_information: 999,
      c6_faculty_contributions: 999,
      c7_facilities_support: 999,
      c8_continuous_improvement: 999,
      c9_support_governance: 999,
    });

    expect(overflow.breakdown.c1_curriculum).toBe(NBA_MAX_MARKS.c1_curriculum);
    expect(overflow.breakdown.c2_teaching_learning).toBe(NBA_MAX_MARKS.c2_teaching_learning);
    expect(overflow.breakdown.c5_faculty_information).toBe(NBA_MAX_MARKS.c5_faculty_information);
    expect(overflow.breakdown.c7_facilities_support).toBe(NBA_MAX_MARKS.c7_facilities_support);
    expect(overflow.breakdown.c8_continuous_improvement).toBe(NBA_MAX_MARKS.c8_continuous_improvement);
    expect(overflow.totalEarned).toBe(NBA_TOTAL_MAX_MARKS);
    expect(overflow.totalMax).toBe(1000);
  });

  it('Scenario 7: C10 is excluded from the canonical nine-criterion framework', () => {
    expect(GAPC_V4_TIER_II.criteria).toHaveLength(9);
    expect(GAPC_V4_TIER_II.totalMarks).toBe(1000);

    const codes = getFrameworkCriteria(GAPC_V4_TIER_II_CONFIG).map((c) => c.code);
    expect(codes).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9']);
    expect(codes).not.toContain('C10');

    expect(isValidNBACriterionCode('C9')).toBe(true);
    expect(isValidNBACriterionCode('C10')).toBe(false);
  });

  it('Validation flags incomplete and out-of-bounds SAR criterion states cleanly', async () => {
    const emptySar = await collectVerifiedSARData({ collegeId: 'empty-validation-inst' });
    const val = validateSARDataset(emptySar);
    expect(val.overallValid).toBe(false);
    expect(val.readinessGate).toBe('Incomplete — Critical Blockers');
    expect(val.criterionChecks).toHaveLength(9);
  });
});
