'use client';

import {
  C5FDPActivity,
  C5Innovation,
  C5ResearchPublication,
  C5ResearchProject,
  fetchFDPActivities,
  fetchInnovations,
  fetchResearchPublications,
  fetchResearchProjects,
} from './criterion5-data';
import { calculateResearchConsultancyPoints } from './nba-math-engine';
import { getCriterionMaxMarks } from './framework/gapc-v4-tier2';

export interface C6ContributionSubScore {
  key: string;
  title: string;
  maxMarks: number;
  earnedMarks: number;
  percentage: number;
  detail: string;
}

export interface C6ContributionScore {
  subScores: C6ContributionSubScore[];
  totalEarned: number;
  totalMax: number;
  overallPercentage: number;
  sponsoredLakhs: number;
  consultancyLakhs: number;
  patentCount: number;
  warnings: string[];
}

export function extractProjectAmountLakhs(project: C5ResearchProject): number {
  const rec = project as C5ResearchProject & {
    amount_sanctioned?: number;
    amount_lakhs?: number;
  };
  if (typeof rec.amount_lakhs === 'number' && !Number.isNaN(rec.amount_lakhs)) {
    return Math.max(0, rec.amount_lakhs);
  }
  const raw = Number(rec.amount_sanctioned ?? rec.amount ?? 0);
  if (Number.isNaN(raw) || raw <= 0) return 0;
  // Values stored in Rs. (>= 1000) convert to Lakhs; smaller values are already Lakhs.
  return raw >= 1000 ? raw / 100000 : raw;
}

export function isConsultancyProject(project: C5ResearchProject): boolean {
  const rec = project as C5ResearchProject & { project_type?: string };
  if ((rec.project_type || '').toLowerCase() === 'consultancy') return true;
  const text = `${rec.funding_agency || ''} ${rec.title || ''}`.toLowerCase();
  return text.includes('consultancy') || text.includes('industry');
}

export function computeC6ContributionScore(
  fdpActivities: C5FDPActivity[],
  innovations: C5Innovation[],
  publications: C5ResearchPublication[],
  projects: C5ResearchProject[]
): C6ContributionScore {
  const warnings: string[] = [];

  // 6.1 Professional Development / FDPs & MOOCs (20 Marks)
  const fdpCount = fdpActivities.length;
  const fdpEarned = Number(Math.min(20, fdpCount * 2).toFixed(1));
  if (fdpCount === 0) warnings.push('6.1: No FDP / STTP / MOOC records found.');

  // 6.2 Academic & Pedagogical Innovations (20 Marks)
  const innCount = innovations.length;
  const innEarned = Number(Math.min(20, innCount * 2).toFixed(1));
  if (innCount === 0) warnings.push('6.2: No faculty innovations recorded.');

  // 6.3 Quality Research Publications (35 Marks)
  const nonPatentPubs = publications.filter((p) => p.publication_type !== 'patent');
  let weightedPubPoints = 0;
  for (const pub of nonPatentPubs) {
    const idx = (pub.indexed_in || 'none').toLowerCase();
    if (idx === 'sci' || idx === 'scopus' || idx === 'wos') weightedPubPoints += 3.5;
    else if (idx === 'ugc_care' || idx === 'esci') weightedPubPoints += 2.0;
    else weightedPubPoints += 1.0;
  }
  const pubEarned = Number(Math.min(35, weightedPubPoints).toFixed(1));
  if (nonPatentPubs.length === 0) warnings.push('6.3: No indexed journal/conference publications recorded.');

  // 6.4 Sponsored Research Projects (15 Marks) + Consultancy (15 Marks) = 30 Marks
  const sponsoredProjects = projects.filter((p) => !isConsultancyProject(p));
  const consultancyProjects = projects.filter((p) => isConsultancyProject(p));

  const sponsoredLakhs = Number(
    sponsoredProjects.reduce((sum, p) => sum + extractProjectAmountLakhs(p), 0).toFixed(2)
  );
  const consultancyLakhs = Number(
    consultancyProjects.reduce((sum, p) => sum + extractProjectAmountLakhs(p), 0).toFixed(2)
  );

  const sponsoredMarks = calculateResearchConsultancyPoints(sponsoredLakhs);
  const consultancyMarks = calculateResearchConsultancyPoints(consultancyLakhs);
  const fundingEarned = Number(Math.min(30, sponsoredMarks + consultancyMarks).toFixed(1));
  if (projects.length === 0) warnings.push('6.4: No sponsored R&D or consultancy projects recorded.');

  // 6.5 Patents & IPR Contributions (15 Marks)
  const patentCount = publications.filter((p) => p.publication_type === 'patent').length;
  const patentEarned = Number(Math.min(15, patentCount * 3).toFixed(1));
  if (patentCount === 0) warnings.push('6.5: No patents / IPR entries recorded.');

  const subScores: C6ContributionSubScore[] = [
    {
      key: '6.1',
      title: 'Professional Development (FDPs, STTPs & Certifications)',
      maxMarks: 20,
      earnedMarks: fdpEarned,
      percentage: (fdpEarned / 20) * 100,
      detail: `${fdpCount} FDP/STTP programs recorded`,
    },
    {
      key: '6.2',
      title: 'Academic, Pedagogical & Product Innovations',
      maxMarks: 20,
      earnedMarks: innEarned,
      percentage: (innEarned / 20) * 100,
      detail: `${innCount} faculty innovations logged`,
    },
    {
      key: '6.3',
      title: 'Peer-Reviewed Research Publications (SCI/Scopus/WoS)',
      maxMarks: 35,
      earnedMarks: pubEarned,
      percentage: (pubEarned / 35) * 100,
      detail: `${nonPatentPubs.length} publications (weighted score ${weightedPubPoints.toFixed(1)})`,
    },
    {
      key: '6.4',
      title: 'Sponsored R&D Grants & Consultancy Projects',
      maxMarks: 30,
      earnedMarks: fundingEarned,
      percentage: (fundingEarned / 30) * 100,
      detail: `R&D ₹${sponsoredLakhs}L (${sponsoredMarks}/15) + Consultancy ₹${consultancyLakhs}L (${consultancyMarks}/15)`,
    },
    {
      key: '6.5',
      title: 'Patents Published / Granted & IPR',
      maxMarks: 15,
      earnedMarks: patentEarned,
      percentage: (patentEarned / 15) * 100,
      detail: `${patentCount} patent / IPR filings`,
    },
  ];

  const c6MaxMarks = getCriterionMaxMarks('C6');
  const totalEarned = Number(subScores.reduce((s, item) => s + item.earnedMarks, 0).toFixed(1));
  const clampedTotal = Math.min(c6MaxMarks, totalEarned);
  return {
    subScores,
    totalEarned: clampedTotal,
    totalMax: c6MaxMarks,
    overallPercentage: c6MaxMarks > 0 ? Number(((clampedTotal / c6MaxMarks) * 100).toFixed(1)) : 0,
    sponsoredLakhs,
    consultancyLakhs,
    patentCount,
    warnings,
  };
}

export async function loadAndComputeC6ContributionScore(
  collegeId?: string
): Promise<{
  score: C6ContributionScore;
  fdpActivities: C5FDPActivity[];
  innovations: C5Innovation[];
  publications: C5ResearchPublication[];
  projects: C5ResearchProject[];
}> {
  const [fdpActivities, innovations, publications, projects] = await Promise.all([
    fetchFDPActivities(collegeId),
    fetchInnovations(collegeId),
    fetchResearchPublications(collegeId),
    fetchResearchProjects(collegeId),
  ]);
  return {
    score: computeC6ContributionScore(fdpActivities, innovations, publications, projects),
    fdpActivities,
    innovations,
    publications,
    projects,
  };
}
