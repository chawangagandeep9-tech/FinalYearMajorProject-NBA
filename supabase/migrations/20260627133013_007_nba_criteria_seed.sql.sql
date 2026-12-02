-- NBA Accreditation Management System - Seed Data
-- Part 7: NBA Criteria, Sample College, and Admin User

-- Insert NBA Criteria (Tier-II Institutions)
INSERT INTO nba_criteria (criterion_number, name, description, weightage, max_marks, order_index) VALUES
(1, 'Vision, Mission and Program Educational Objectives (PEOs)', 
 'To ensure that the Institution and Department have clearly stated Vision, Mission and Program Educational Objectives (PEOs) that are disseminated to stakeholders.', 
 10.00, 50, 1),
(2, 'Program Outcomes (POs) and Program Specific Outcomes (PSOs)', 
 'To ensure that the Program Outcomes (POs) and Program Specific Outcomes (PSOs) are listed and published in the website and other documents.', 
 15.00, 75, 2),
(3, 'Curriculum and Teaching-Learning Process', 
 'To ensure that the curriculum is designed to achieve POs and PSOs and the teaching learning process is effective.', 
 30.00, 150, 3),
(4, 'Student Performance and Learning Outcomes', 
 'To ensure that there is evidence of student performance and attainment of POs and PSOs through direct and indirect assessment.', 
 25.00, 125, 4),
(5, 'Faculty Quality, Contribution and Development', 
 'To ensure that there are adequate number of qualified faculty members and they contribute to the institutional development.', 
 10.00, 50, 5),
(6, 'Infrastructure and Learning Resources', 
 'To ensure that there is adequate infrastructure and learning resources to achieve POs and PSOs.', 
 5.00, 25, 6),
(7, 'Governance, Institutional Support and Financial Resources', 
 'To ensure that there is proper governance structure, institutional support and adequate financial resources.', 
 5.00, 25, 7);

-- Sub-criteria for Criterion 1
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 101, 'Vision and Mission Statements', 'Clear Vision and Mission statements are stated', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 1), id, true, 1
FROM nba_criteria WHERE criterion_number = 1;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 102, 'Program Educational Objectives (PEOs)', 'PEOs are stated and published', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 1), id, true, 2
FROM nba_criteria WHERE criterion_number = 1;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 103, 'Dissemination of Vision, Mission and PEOs', 'Vision, Mission and PEOs are communicated to stakeholders', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 1), id, true, 3
FROM nba_criteria WHERE criterion_number = 1;

-- Sub-criteria for Criterion 2
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 201, 'Program Outcomes (POs)', 'POs are identified, stated and published', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 2), id, true, 1
FROM nba_criteria WHERE criterion_number = 2;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 202, 'Program Specific Outcomes (PSOs)', 'PSOs are identified, stated and published', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 2), id, true, 2
FROM nba_criteria WHERE criterion_number = 2;

-- Sub-criteria for Criterion 3
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 301, 'Curriculum Design and Development', 'Curriculum is designed considering the needs of stakeholders and is updated regularly', (SELECT weightage/4 FROM nba_criteria WHERE criterion_number = 3), id, true, 1
FROM nba_criteria WHERE criterion_number = 3;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 302, 'Teaching-Learning Process', 'Teaching learning process is effective and incorporates innovative methods', (SELECT weightage/4 FROM nba_criteria WHERE criterion_number = 3), id, true, 2
FROM nba_criteria WHERE criterion_number = 3;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 303, 'Course Outcomes and CO-PO-PSO Mapping', 'Course outcomes are stated and mapped to POs and PSOs', (SELECT weightage/4 FROM nba_criteria WHERE criterion_number = 3), id, true, 3
FROM nba_criteria WHERE criterion_number = 3;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 304, 'Student Assessment Process', 'Student assessment process is effective for measuring attainment', (SELECT weightage/4 FROM nba_criteria WHERE criterion_number = 3), id, true, 4
FROM nba_criteria WHERE criterion_number = 3;

-- Sub-criteria for Criterion 4
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 401, 'CO Attainment', 'Course outcome attainment is calculated and documented', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 4), id, true, 1
FROM nba_criteria WHERE criterion_number = 4;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 402, 'PO and PSO Attainment', 'Program outcome and PSO attainment is calculated using direct and indirect methods', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 4), id, true, 2
FROM nba_criteria WHERE criterion_number = 4;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 403, 'Success Rate', 'Pass percentage, placement rate and other success metrics', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 4), id, true, 3
FROM nba_criteria WHERE criterion_number = 4;

-- Sub-criteria for Criterion 5
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 501, 'Faculty Qualification and Adequacy', 'Adequate number of qualified faculty members', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 5), id, true, 1
FROM nba_criteria WHERE criterion_number = 5;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 502, 'Faculty Contribution and Professional Development', 'Faculty contributions in research, consultancy and professional development', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 5), id, true, 2
FROM nba_criteria WHERE criterion_number = 5;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 503, 'API Score', 'Faculty members have good API scores as per UGC norms', (SELECT weightage/3 FROM nba_criteria WHERE criterion_number = 5), id, true, 3
FROM nba_criteria WHERE criterion_number = 5;

-- Sub-criteria for Criterion 6
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 601, 'Classroom and Laboratory Facilities', 'Adequate classrooms and laboratories with modern equipment', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 6), id, true, 1
FROM nba_criteria WHERE criterion_number = 6;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 602, 'Library and Computing Facilities', 'Library with adequate resources and computing facilities', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 6), id, true, 2
FROM nba_criteria WHERE criterion_number = 6;

-- Sub-criteria for Criterion 7
INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 701, 'Governance and Institutional Support', 'Proper governance structure and institutional support', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 7), id, true, 1
FROM nba_criteria WHERE criterion_number = 7;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, parent_criterion_id, is_sub_criterion, order_index) 
SELECT 702, 'Financial Resources and Allocation', 'Adequate financial resources and proper allocation', (SELECT weightage/2 FROM nba_criteria WHERE criterion_number = 7), id, true, 2
FROM nba_criteria WHERE criterion_number = 7;