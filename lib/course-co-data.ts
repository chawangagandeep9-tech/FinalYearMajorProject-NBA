export interface COItem {
  code: string;
  description: string;
  bloomLevel: string;
}

export interface COMappingRow {
  co: string;
  po1: number; po2: number; po3: number; po4: number; po5: number; po6: number;
  po7: number; po8: number; po9: number; po10: number; po11: number; po12: number;
  pso1: number; pso2: number;
}

export interface CODetail {
  code: string;
  name: string;
  description: string;
  outcomes: string[];
  cos: COItem[];
  mapping: COMappingRow[];
}

export const programOutcomes: { code: string; description: string }[] = [
  { code: 'PO1', description: 'Engineering Knowledge: Apply the knowledge of mathematics, science, engineering fundamentals, and an engineering specialization to the solution of complex engineering problems.' },
  { code: 'PO2', description: 'Problem Analysis: Identify, formulate, review research literature, and analyze complex engineering problems reaching substantiated conclusions using first principles of mathematics, natural sciences, and engineering sciences.' },
  { code: 'PO3', description: 'Design/Development of Solutions: Design solutions for complex engineering problems and design system components or processes that meet the specified needs with appropriate consideration for the public health and safety, and the cultural, societal, and environmental considerations.' },
  { code: 'PO4', description: 'Conduct Investigations of Complex Problems: Use research-based knowledge and research methods including design of experiments, analysis and interpretation of data, and synthesis of the information to provide valid conclusions.' },
  { code: 'PO5', description: 'Modern Tool Usage: Create, select, and apply appropriate techniques, resources, and modern engineering and IT tools including prediction and modeling to complex engineering activities with an understanding of the limitations.' },
  { code: 'PO6', description: 'The Engineer and Society: Apply reasoning informed by the contextual knowledge to assess societal, health, safety, legal and cultural issues and the consequent responsibilities relevant to the professional engineering practice.' },
  { code: 'PO7', description: 'Environment and Sustainability: Understand the impact of the professional engineering solutions in societal and environmental contexts, and demonstrate the knowledge of, and need for sustainable development.' },
  { code: 'PO8', description: 'Ethics: Apply ethical principles and commit to professional ethics and responsibilities and norms of the engineering practice.' },
  { code: 'PO9', description: 'Individual and Team Work: Function effectively as an individual, and as a member or leader in diverse teams, and in multidisciplinary settings.' },
  { code: 'PO10', description: 'Communication: Communicate effectively with the engineering community and with society at large, such as, being able to comprehend and write effective reports and design documentation, make effective presentations, and give and receive clear instructions.' },
  { code: 'PO11', description: 'Project Management and Finance: Demonstrate knowledge and understanding of the engineering and management principles and apply these to one\'s own work, as a member and leader in a team, to manage projects and in multidisciplinary environments.' },
  { code: 'PO12', description: 'Life-Long Learning: Recognize the need for, and have the preparation and ability to engage in independent and life-long learning in the broadest context of technological change.' },
];

export const programSpecificOutcomes: { code: string; description: string }[] = [
  { code: 'PSO1', description: 'Apply the knowledge of Computer Science and Engineering to analyze, design, and implement complex engineering problems.' },
  { code: 'PSO2', description: 'Use modern engineering tools and technologies to develop innovative solutions for real-world problems.' },
  { code: 'PSO3', description: 'Demonstrate professional ethics, teamwork, and effective communication in multidisciplinary projects.' },
];

export const mappingStrengthLabels: Record<string, { label: string; className: string }> = {
  '1': { label: 'S', className: 'text-blue-600 font-semibold' },
  '2': { label: 'M', className: 'text-amber-600 font-semibold' },
  '3': { label: 'H', className: 'text-green-600 font-semibold' },
};

const bloomLevels = ['Apply', 'Analyze', 'Evaluate', 'Understand', 'Create', 'Design'];

const courseCODescriptions: Record<string, string[]> = {
  '18MAT11': ['Apply knowledge of calculus and linear algebra to solve engineering problems.', 'Analyze mathematical models using differential equations.', 'Evaluate limits, continuity, and differentiability of functions.', 'Apply matrix algebra to solve systems of linear equations.'],
  '18PHY12': ['Understand fundamental concepts of physics including optics and quantum mechanics.', 'Apply wave mechanics to engineering problems.', 'Analyze the behavior of light in optical systems.'],
  '18CIV13': ['Understand basic civil engineering concepts and materials.', 'Apply surveying principles for measurement and mapping.'],
  '18EME14': ['Understand fundamental mechanical engineering concepts.', 'Apply thermodynamics principles to engineering systems.', 'Analyze mechanical systems and components.'],
  '18ELE15': ['Understand basic electrical circuits and components.', 'Apply Kirchhoff\'s laws to circuit analysis.', 'Analyze electrical machines and their applications.'],
  '18CPS16': ['Write programs in C language using basic constructs.', 'Apply programming concepts to solve computational problems.', 'Implement algorithms using functions and arrays.', 'Use pointers and structures effectively.', 'Develop modular programs using file handling.'],
  '18MAT21': ['Apply advanced calculus techniques to engineering problems.', 'Use numerical methods for solving equations.', 'Evaluate multiple integrals and their applications.', 'Apply vector calculus to physical problems.'],
  '18CHE22': ['Understand chemical bonding and molecular structure.', 'Apply electrochemical principles in engineering.', 'Analyze water treatment and corrosion processes.'],
  '18ELN23': ['Understand semiconductor devices and their characteristics.', 'Apply diode and transistor circuits in electronics.', 'Analyze operational amplifier circuits.'],
  '18CPS25': ['Apply object-oriented programming principles in C++.', 'Implement classes, inheritance, and polymorphism.', 'Use templates and exception handling.', 'Develop applications using STL.'],
  '18CPC26': ['Understand data structures and their applications.', 'Implement arrays, linked lists, stacks, and queues.', 'Apply trees and graphs for problem solving.', 'Analyze algorithm complexity.', 'Implement sorting and searching algorithms.'],
  '18MAT31': ['Apply discrete mathematical structures to computing problems.', 'Analyze logical expressions and set operations.', 'Apply graph theory to network problems.', 'Understand algebraic structures and combinatorics.'],
  '18CS32': ['Understand digital logic design principles.', 'Design combinational and sequential circuits.', 'Analyze digital systems using Boolean algebra.', 'Implement flip-flops and counters.'],
  '18CS33': ['Understand computer organization and architecture.', 'Analyze CPU data path and control unit design.', 'Evaluate memory hierarchy and I/O systems.', 'Apply pipelining and parallel processing concepts.'],
  '18CS34': ['Apply software engineering principles to project development.', 'Analyze software requirements and specifications.', 'Design software using UML diagrams.', 'Implement testing and maintenance strategies.', 'Evaluate software quality metrics.'],
  '18CS35': ['Apply Java programming fundamentals.', 'Implement OOP concepts in Java.', 'Use exception handling and multithreading.', 'Develop GUI applications using Java.'],
  '18MAT41': ['Apply graph theory to solve engineering problems.', 'Analyze combinatorial structures and algorithms.', 'Use graph algorithms for optimization.'],
  '18CS42': ['Analyze algorithm complexity using asymptotic notation.', 'Apply divide-and-conquer and greedy strategies.', 'Implement dynamic programming and backtracking.', 'Evaluate NP-completeness of problems.', 'Design efficient algorithms for sorting and searching.'],
  '18CS43': ['Understand operating system concepts and structures.', 'Analyze process scheduling and synchronization.', 'Apply memory management techniques.', 'Implement file system and I/O management.'],
  '18CS44': ['Understand database models and architecture.', 'Design databases using ER modeling and normalization.', 'Apply SQL for data definition and manipulation.', 'Implement transactions and concurrency control.', 'Analyze query processing and optimization.'],
  '18CS45': ['Apply HTML, CSS, and JavaScript for web development.', 'Design responsive web interfaces.', 'Implement server-side programming concepts.', 'Develop web applications using frameworks.'],
  '18CS51': ['Understand network architecture and protocols.', 'Analyze data link layer and MAC protocols.', 'Apply network layer routing algorithms.', 'Evaluate transport layer mechanisms.'],
  '18CS52': ['Understand formal languages and automata theory.', 'Apply regular expressions and finite automata.', 'Analyze context-free grammars and pushdown automata.', 'Evaluate Turing machines and computability.'],
  '18CS53': ['Understand compiler design phases.', 'Implement lexical analysis and parsing.', 'Apply syntax-directed translation.', 'Analyze code generation and optimization.'],
  '18CS54': ['Understand system software concepts.', 'Analyze assemblers, loaders, and linkers.', 'Apply macro processors and text editors.', 'Implement operating system interfaces.'],
  '18CS61': ['Understand software testing principles and techniques.', 'Apply unit, integration, and system testing.', 'Implement test case design strategies.', 'Analyze test coverage and automation.'],
  '18CS62': ['Apply OOM principles using UML.', 'Design software using design patterns.', 'Implement modeling for real-time systems.', 'Analyze software architecture styles.'],
  '18CS63': ['Apply advanced Java features for enterprise development.', 'Implement JDBC for database connectivity.', 'Use servlets and JSP for web applications.', 'Develop distributed applications using RMI.'],
  '18CS64': ['Understand cloud computing models and architecture.', 'Apply virtualization and containerization.', 'Analyze cloud service models (IaaS, PaaS, SaaS).', 'Implement cloud deployment and management.'],
  '18CS71': ['Understand computer graphics principles.', 'Implement 2D and 3D transformations.', 'Apply rendering and shading techniques.', 'Analyze graphics algorithms and visualization.'],
  '18CS72': ['Understand AI concepts and search strategies.', 'Apply knowledge representation and reasoning.', 'Implement machine learning algorithms.', 'Analyze natural language processing techniques.'],
  '18CS73': ['Understand information retrieval models.', 'Apply text processing and indexing techniques.', 'Implement web search algorithms.', 'Analyze evaluation metrics for IR systems.'],
  '18CS81': ['Understand IoT architecture and protocols.', 'Apply sensor networks and edge computing.', 'Implement IoT data management and analytics.', 'Analyze IoT security and privacy.'],
  // ─── VTU 2022 SCHEME (LATEST NEP-2020 OBE COURSES) ───────────────
  'BCS301': ['Apply discrete probability distributions to compute software reliability.', 'Construct Markov chains for stochastic modeling.', 'Apply graph theory algorithms in networks.', 'Analyze statistical sampling distributions.'],
  'BCS302': ['Minimize combinational logic expressions using Karnaugh maps and Quine-McCluskey.', 'Design sequential logic circuits using flip-flops and registers.', 'Analyze single-bus and multi-bus CPU control units.', 'Evaluate cache memory hierarchy and virtual memory mapping.'],
  'BCS303': ['Analyze CPU scheduling and multiprocessor thread management.', 'Evaluate deadlock conditions and semaphores synchronization.', 'Design virtual memory demand paging algorithms.', 'Configure Linux and Windows access control file systems.'],
  'BCS304': ['Implement linear data structures: stacks, queues, and linked lists in C/C++.', 'Traverse and balance AVL, Red-Black, and B-trees.', 'Apply graph traversal BFS and DFS for connectivity.', 'Evaluate hash functions and collision resolution strategies.'],
  'BCSL305': ['Develop dynamic memory management code for stacks and linked lists.', 'Benchmark empirical time complexity of sorting algorithms.'],
  'BCS306A': ['Apply object-oriented principles: encapsulation, inheritance, and polymorphism in Java.', 'Implement thread synchronization and custom exception hierarchies.', 'Build event-driven graphical interfaces using Java Swing/JavaFX.'],
  'BCS401': ['Formulate asymptotic notations (O, Omega, Theta) for recurrence equations.', 'Apply divide-and-conquer and greedy strategies for optimization.', 'Solve dynamic programming and branch-and-bound graph problems.', 'Prove NP-Completeness and reduction of computational problems.'],
  'BCS402': ['Program ARM Cortex-M microcontrollers in assembly and embedded C.', 'Configure timer interrupts, PWM, and ADC sensors.', 'Design serial communication interfaces using UART, SPI, and I2C.'],
  'BCS403': ['Design conceptual data models using Enhanced ER diagrams.', 'Formulate complex nested SQL queries and relational algebra expressions.', 'Normalize schemas to 3NF and Boyce-Codd Normal Form (BCNF).', 'Manage ACID transactions, two-phase locking, and recovery.'],
  'BCS501': ['Formulate Software Requirement Specifications (SRS) using Agile User Stories.', 'Model object-oriented system architectures using UML class and sequence diagrams.', 'Apply automated testing frameworks (JUnit/Selenium) and CI/CD pipelines.', 'Estimate software cost and effort using COCOMO-II metrics.'],
  'BCS502': ['Analyze protocol operations across physical, data link, and network layers.', 'Implement shortest-path routing algorithms (Dijkstra, Bellman-Ford).', 'Evaluate TCP sliding window flow control and congestion avoidance.', 'Configure enterprise firewalls, NAT, and DNS/DHCP services.'],
  'BCS503': ['Construct Deterministic and Non-deterministic Finite Automata (DFA/NFA).', 'Formulate Context-Free Grammars (CFG) and Pushdown Automata (PDA).', 'Design multi-tape Turing machines for complex languages.', 'Determine language decidability and Halting Problem limits.'],
  'BCS601': ['Configure hypervisors, Docker containers, and Kubernetes orchestration.', 'Architect elastic auto-scaling infrastructure on AWS and Azure clouds.', 'Implement identity management, IAM policies, and cloud SLA monitoring.'],
  'BCS602': ['Train supervised learning models: Support Vector Machines, Random Forests, and Gradient Boosting.', 'Execute unsupervised clustering using K-Means and Gaussian Mixture Models.', 'Formulate multi-layer perceptrons and backpropagation gradient descent.', 'Evaluate model performance using ROC-AUC, precision, recall, and cross-validation.'],
  'BCS701': ['Design smart edge computing nodes using Raspberry Pi and ESP32 microcontrollers.', 'Implement lightweight communication protocols: MQTT, CoAP, and WebSockets.', 'Integrate sensor telemetry streams into cloud analytics dashboards.'],
  'BCS702': ['Program shared-memory multi-core architectures using OpenMP directives.', 'Execute distributed-memory message passing using MPI on cluster nodes.', 'Develop high-performance GPU kernels using NVIDIA CUDA.'],
  'BCS703': ['Implement symmetric block ciphers (AES) and public-key cryptosystems (RSA, ECC).', 'Generate cryptographically secure SHA-256 hashes and digital signatures.', 'Mitigate network intrusion threats, DDoS, and cross-site scripting vulnerabilities.'],
  'BAI301': ['Apply multivariable calculus and gradients in optimization.', 'Compute eigenvalues, eigenvectors, and singular value decomposition (SVD).', 'Formulate Bayesian inference and probability densities for ML models.'],
  'BAI402': ['Formulate state-space search using A* and Minimax algorithms.', 'Model knowledge bases using first-order predicate logic and resolution.', 'Construct Bayesian Belief Networks under uncertainty.'],
  'BEC301': ['Evaluate Cauchy-Riemann conditions and contour integration.', 'Compute continuous and discrete Fourier transforms for signal decomposition.', 'Apply Z-transforms in linear time-invariant system analysis.'],
  'BEC302': ['Design combinational circuits using behavioral and dataflow Verilog HDL.', 'Synthesize sequential controllers on Xilinx FPGA devices.', 'Analyze timing closure and setup/hold hazards in digital systems.'],
  'BME303': ['Apply the first and second laws of thermodynamics to closed and open systems.', 'Evaluate entropy generation and exergy destruction in thermal processes.', 'Analyze ideal and reheat Rankine steam power cycles.'],
  'BCV302': ['Draw shear force and bending moment diagrams for determinate and indeterminate beams.', 'Calculate principal stresses and maximum shear using Mohr\'s circle.', 'Evaluate Euler and Rankine column buckling loads.'],
};

function generateMapping(count: number): COMappingRow[] {
  const rows: COMappingRow[] = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      co: `CO${i + 1}`,
      po1: (i % 3) + 1, po2: ((i + 1) % 3) + 1, po3: ((i + 2) % 3) + 1,
      po4: (i % 3) + 1, po5: ((i + 1) % 3) + 1, po6: ((i + 2) % 3) + 1,
      po7: (i % 2) + 1, po8: ((i + 1) % 2) + 1, po9: (i % 3) + 1,
      po10: ((i + 1) % 3) + 1, po11: (i % 2) + 1, po12: ((i + 2) % 3) + 1,
      pso1: (i % 3) + 1, pso2: ((i + 1) % 3) + 1,
    });
  }
  return rows;
}

export function getCourseCODetails(
  code: string,
  name: string,
  outcomeCount: number,
  _branch: string
): CODetail {
  const descriptions = courseCODescriptions[code] || [];
  const cos: COItem[] = [];
  const outcomes: string[] = [];
  for (let i = 0; i < outcomeCount; i++) {
    const desc = descriptions[i] || `Apply the concepts of ${name} to solve engineering problems.`;
    const bloom = bloomLevels[i % bloomLevels.length];
    cos.push({ code: `CO${i + 1}`, description: desc, bloomLevel: bloom });
    outcomes.push(`CO${i + 1}: ${desc}`);
  }
  return {
    code,
    name,
    description: `Course outcomes for ${name} (${code})`,
    outcomes,
    cos,
    mapping: generateMapping(outcomeCount),
  };
}
