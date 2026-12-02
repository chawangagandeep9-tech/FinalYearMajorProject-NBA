import {
  calculateNcRFCredits,
  calculateArticulationAverage,
  calculateEnrolmentRatio,
  calculateSuccessRate,
  calculateAcademicPerformance,
  calculatePlacementIndex,
  calculateSFR,
  calculateFQI,
  calculateCadreProportion,
  calculateFacultyRetention,
  calculateResearchConsultancyPoints,
  calculateFirstYearSFRMarks,
  aggregateNBAScore,
} from '../lib/nba-math-engine';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log('Testing NBA Mathematical Engine (UG-EG Tier-II V4.0)...');

// 1. NcRF Credits: Total Hours / 30
const creditTest = calculateNcRFCredits(45, 15, 30, 0); // 90 hours => 3.0 credits
assert(creditTest.totalHours === 90, 'Total hours should be 90');
assert(creditTest.credits === 3.0, 'Credits should be 3.0');
console.log('✔ NcRF Credits test passed:', creditTest);

// 2. Articulation average: ignores 0 / '-'
const artTest = calculateArticulationAverage([3, 2, 0, 3, 0, 2]); // sum 10 / 4 = 2.5
assert(artTest.average === 2.5, 'Average should be 2.5');
assert(artTest.mappedCount === 4, 'Mapped count should be 4');
console.log('✔ Articulation Average test passed:', artTest);

// 3. Enrolment Ratio: >= 90% -> 20 marks
const erTest = calculateEnrolmentRatio([
  { sanctionedN: 120, admittedN1: 110, supernumeraryN4: 5 }, // 115/120 = 95.83%
  { sanctionedN: 120, admittedN1: 108, supernumeraryN4: 4 }, // 112/120 = 93.33%
  { sanctionedN: 120, admittedN1: 112, supernumeraryN4: 3 }, // 115/120 = 95.83%
]);
assert(erTest.marks === 20, 'Marks should be 20 for >= 90%');
console.log('✔ Enrolment Ratio test passed:', erTest);

// 4. Success Rate: 1.5 * (Avg SR / 10) capped at 15
const srTest = calculateSuccessRate([
  {
    sanctionedN: 120,
    admittedN1: 115,
    lateralN2: 12, // capped at 12
    graduatedWithoutBacklogs: 85,
    graduatedWithBacklogs: 25,
  },
]);
assert(srTest.marks > 0 && srTest.marks <= 15, 'Success rate marks valid');
console.log('✔ Success Rate test passed:', srTest);

// 5. Academic Performance Index: API = X * (Y/Z)
const apiTest = calculateAcademicPerformance([
  { studyYear: 1, meanGpaPercentageX: 7.8, successfulProceedingY: 100, totalAppearedZ: 110 },
  { studyYear: 2, meanGpaPercentageX: 7.5, successfulProceedingY: 95, totalAppearedZ: 105 },
  { studyYear: 3, meanGpaPercentageX: 8.2, successfulProceedingY: 98, totalAppearedZ: 102 },
]);
assert(apiTest.totalMarks > 0 && apiTest.totalMarks <= 30, 'API marks valid');
console.log('✔ Academic Performance test passed:', apiTest);

// 6. Placement Index: Points = 0.3 * P (Max 30)
const placeTest = calculatePlacementIndex([
  { finalYearStrengthFS: 100, placedX: 75, higherStudiesY: 10, entrepreneurshipZ: 5 }, // 90%
]);
assert(placeTest.marks === 27, 'Placement marks should be 27 (0.3 * 90)');
console.log('✔ Placement Index test passed:', placeTest);

// 7. Student Faculty Ratio (SFR)
const sfrTest = calculateSFR({
  totalStudentsS: 450,
  regularFacultyF: 28,
  professorsOfPracticePoP: 2,
  womenPoP: 1,
});
assert(sfrTest.sfr === 15, 'SFR should be 15');
assert(sfrTest.marks === 30, 'SFR score should be 30 for SFR <= 15');
console.log('✔ SFR test passed:', sfrTest);

// 8. Faculty Qualification Index (FQI)
const fqiTest = calculateFQI(450, 15, 10); // RF = 22.5
assert(fqiTest.marks > 0 && fqiTest.marks <= 25, 'FQI score valid');
console.log('✔ FQI test passed:', fqiTest);

// 9. Faculty Cadre Proportion
const cadreTest = calculateCadreProportion(450, 3, 5, 15);
assert(cadreTest.marks > 0 && cadreTest.marks <= 25, 'Cadre score valid');
console.log('✔ Cadre Proportion test passed:', cadreTest);

// 10. Research & Consultancy Points
assert(calculateResearchConsultancyPoints(16.5) === 15, '>=15 Lacs should be 15');
assert(calculateResearchConsultancyPoints(7.2) === 6, '6-9 Lacs should be 6');
assert(calculateResearchConsultancyPoints(0.5) === 0, '<1 Lac should be 0');
console.log('✔ Research points test passed');

// 11. Aggregate 1000-Point Model
const totalScoreTest = aggregateNBAScore({
  c1_curriculum_peos: 105,
  c2_outcomes_attainment: 88,
  c3_teaching_learning: 108,
  c4_student_performance: 102,
  c5_faculty_information: 89,
  c6_facilities_support: 110,
  c7_continuous_improvement: 72,
  c8_first_year_academics: 45,
  c9_student_support: 108,
  c10_governance_budget: 65,
});
assert(totalScoreTest.totalEarned === 892, 'Total earned score should be 892');
assert(totalScoreTest.percentage === 89.2, 'Percentage should be 89.2%');
assert(totalScoreTest.accreditationStatus === 'Accredited (6 Years)', 'Accredited for 6 Years');
console.log('✔ Master 1000-Point Aggregation test passed:', totalScoreTest);

console.log('ALL NBA MATHEMATICAL ENGINE TESTS PASSED PERFECTLY! 🚀');
