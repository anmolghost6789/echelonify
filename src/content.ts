// All copy lives here so the two pages can be re-themed without touching
// layout. Home renders the company story; the evaluator page renders the
// recruitment track. Shared sections read from their own exports.

export const brand = {
  name: 'Echelonify',
  descriptor: 'Human intelligence for AI evaluation',
}

type NavLink = { label: string; href: string }

export const nav: Record<
  'home' | 'experts',
  { links: NavLink[]; aside: NavLink; signIn?: NavLink; cta: NavLink }
> = {
  home: {
    links: [
      { label: 'The problem', href: '#problem' },
      { label: 'What we do', href: '#what' },
      { label: 'Services', href: '#services' },
      { label: 'Domains', href: '#domains' },
      { label: 'Process', href: '#method' },
      { label: 'Trust', href: '#trust' },
    ],
    aside: { label: 'For evaluators', href: '/experts' },
    cta: { label: 'Work with us', href: '#contact' },
  },
  experts: {
    links: [
      { label: 'The work', href: '#work' },
      { label: 'How it works', href: '#how' },
      { label: 'Sample task', href: '#sample' },
      { label: 'Compensation', href: '#pay' },
      { label: 'FAQ', href: '#faq' },
    ],
    aside: { label: 'For organizations', href: '/' },
    signIn: { label: 'Sign in', href: '#' },
    cta: { label: 'Apply to evaluate', href: '#apply' },
  },
}

export const homeHero = {
  eyebrow: 'EXPERT-LED AI EVALUATION',
  title: ['Your AI agents need more than automated tests.', 'They need expert judgment.'],
  highlight: 'expert judgment',
  description: 'Expert-led AI evaluation for organizations building and deploying intelligent agents.',
  primary: { label: 'Work with us', href: '#contact' },
  secondary: { label: 'Become an evaluator', href: '/experts' },
  footnote: 'Managed evaluation programs for AI labs, agent developers and enterprises.',
}

export const problem = {
  eyebrow: 'The problem',
  title: 'Passing a test is not the same as doing the job well.',
  description:
    'Automated evaluation is good at checking whether an output matches a pattern. It is bad at the judgments that decide whether an agent can be trusted with real work.',
  items: [
    {
      title: 'A pass rate hides the failure',
      description:
        'A fixed test suite rewards the answer, not the reasoning. An agent that reaches the right outcome through the wrong steps still scores clean.',
    },
    {
      title: 'The rubric encodes the wrong requirement',
      description:
        'Criteria written without domain review bundle two checks into one, assume facts the prompt never gave, or fail a valid answer outright.',
    },
    {
      title: 'No domain expert signs off',
      description:
        'A general labeler cannot tell whether a coverage promise, a clinical suggestion or a legal citation would survive scrutiny from a practitioner.',
    },
  ],
  closing:
    'The result is a number your team cannot defend — and failures you hear about from customers.',
}

export const whatWeDo = {
  eyebrow: 'What Echelonify does',
  title: 'A managed evaluation layer for the agents you ship.',
  description:
    'We take the questions automated tests cannot answer — is the criteria fair, is the behavior correct, would an expert sign this off — and run them as a structured, staffed evaluation program.',
  pillars: [
    {
      title: 'We test the test',
      description:
        'Before a task set reaches reviewers, we audit the criteria for ambiguity, bundled checks and requirements the user never gave.',
    },
    {
      title: 'We staff the judgment',
      description:
        'Every task is reviewed by a practitioner in that domain, calibrated against a senior evaluation lead before production work begins.',
    },
    {
      title: 'We report what to fix',
      description:
        'You get scored tasks, the evidence behind every call, rewritten criteria and the failure patterns that repeat across the set.',
    },
  ],
  snapshot: {
    title: 'Engagement snapshot',
    rows: [
      ['Agent surface', 'Customer support · tool-using · multi-turn'],
      ['Task set', 'Representative cases plus the edge cases your suite misses'],
      ['Reviewers', 'Calibrated domain professionals, one lead per program'],
      ['Deliverables', 'Findings, rewritten criteria and failure patterns'],
    ] as [string, string][],
  },
}

export const features = {
  eyebrow: 'Our four service capabilities',
  title: 'Four capabilities, one managed evaluation program',
  description:
    'We design the protocol, staff it with domain professionals and deliver findings your team can act on — as a single engagement or a standing program.',
  items: [
    {
      key: 'evaluation',
      title: 'Agent evaluation',
      description:
        'End-to-end review of how your agent handles representative tasks — the prompt, every tool call and the final answer — scored against your requirements.',
      span: 2,
    },
    {
      key: 'rubric',
      title: 'Rubric engineering',
      description:
        'We audit and rewrite the criteria themselves: ambiguity, bundled checks and assumptions the user never gave, so a valid answer can pass.',
      span: 1,
    },
    {
      key: 'expert',
      title: 'Domain expert evaluation',
      description:
        'Practitioners in medicine, law, finance, engineering and support make the calls automated graders cannot — coverage, clinical advice, citations and policy interpretation.',
      span: 1,
    },
    {
      key: 'quality',
      title: 'Continuous evaluation & QA',
      description:
        'Recurring evaluation cycles as your agent, prompts and product change, with calibration across reviewers and drift checks that keep scores comparable over time.',
      span: 2,
    },
  ],
}

export const deliverables = {
  eyebrow: 'What you get',
  title: 'Every evaluation ends with something actionable.',
  description:
    'We don’t just tell you whether an agent passed or failed. We show you where it succeeded, where it broke, and what needs to improve.',
  items: [
    {
      n: '01',
      title: 'Evaluation results',
      description:
        'Structured assessment of agent performance against agreed task requirements and evaluation criteria.',
    },
    {
      n: '02',
      title: 'Failure analysis',
      description:
        'Identification of incorrect decisions, missed requirements, tool-use failures and inconsistent outcomes.',
    },
    {
      n: '03',
      title: 'Validated rubrics',
      description:
        'Clear, independently testable evaluation criteria, calibrated against domain-specific expectations.',
    },
    {
      n: '04',
      title: 'Improvement insights',
      description:
        'Actionable findings that help engineering and product teams prioritize what to fix.',
    },
  ],
}

export const domains = [
  { name: 'Shopping agents', icon: 'shopping' },
  { name: 'Travel booking', icon: 'travel' },
  { name: 'Coding assistants', icon: 'code' },
  { name: 'Personal finance', icon: 'bank' },
  { name: 'Customer support', icon: 'support' },
  { name: 'Healthcare admin', icon: 'health' },
  { name: 'Legal research', icon: 'legal' },
  { name: 'Game agents', icon: 'game' },
]

export const expertise = {
  eyebrow: 'Domains of expertise',
  title: 'The right expertise for every evaluation.',
  description:
    'From shopping and travel agents to coding assistants, personal finance, customer support, healthcare admin and legal research, our network is staffed with practitioners who already make these judgments in their own work. Every task is matched to a reviewer with the relevant domain background, then calibrated against a senior evaluation lead.',
  note: 'Domains our experts evaluate',
}

export const method = {
  id: 'method',
  eyebrow: 'Process',
  title: 'How our managed evaluation process works',
  description:
    'Every engagement follows the same three stages, whether it is a single audit or a standing program.',
  items: [
    {
      title: 'Scope the evaluation',
      description:
        'We agree the agent surface, the task distribution and the questions your team needs answered before a single reviewer starts.',
    },
    {
      title: 'Design and calibrate',
      description:
        'Your criteria are stress-tested, and every reviewer is calibrated against a senior lead before production tasks begin.',
    },
    {
      title: 'Evaluate and report',
      description:
        'Experts work the task set, disagreements are adjudicated, and you get findings, rewritten criteria and the failure patterns behind them.',
    },
  ],
}

export const trust = {
  eyebrow: 'Confidentiality and quality assurance',
  title: 'Your material stays scoped to the work you commissioned.',
  description:
    'Evaluation touches agent behavior, internal prompts and product plans. We keep the engagement defined, the material restricted and the quality checks visible.',
  items: [
    {
      title: 'Confidentiality agreed before work starts',
      description:
        'Every engagement begins with confidentiality and data-handling terms. Task material, transcripts and findings are used only for the evaluation you commissioned.',
    },
    {
      title: 'Access limited to the assigned reviewers',
      description:
        'Only the domain professionals staffed on your program see its tasks, and they work under confidentiality obligations. Material is not shared across clients or reused for other engagements.',
    },
    {
      title: 'Data handling set per engagement',
      description:
        'We agree what is collected, where it is stored, how long it is retained and when it is returned or deleted, before any task material is shared.',
    },
    {
      title: 'Quality checked before findings ship',
      description:
        'Reviewers are calibrated against a senior evaluation lead, disagreements are adjudicated, and criteria are versioned rather than patched. Every finding is traceable to the transcript and criteria behind it.',
    },
  ],
  note: 'We make no security or compliance claims beyond the terms agreed for a specific engagement. If a requirement cannot be met, we say so before work begins.',
}

export const businessCta = {
  id: 'contact',
  title: 'Discuss your evaluation requirements',
  description:
    'Tell us what your agent does and what you need to know about it. We will come back with a scoped evaluation plan, a timeline and the domain experts we would staff.',
  placeholder: 'you@organization.com',
  button: 'Request a scoping call',
  success: 'Thanks — we will reply within one business day.',
  note: 'Demo form. Addresses are not saved and no email is sent.',
}

export const expertsHero = {
  eyebrow: 'EXPERT NETWORK',
  title: 'Get paid to grade the work of AI agents.',
  description:
    'Echelonify’s evaluator network is made up of independent professionals in medicine, law, finance, engineering, design and support. You bring the domain judgment; we bring the tasks, the criteria and the calibration.',
  primary: { label: 'Apply to evaluate', href: '#apply' },
  secondary: { label: 'See a sample task', href: '#sample' },
  footnote: 'Paid hourly · weekly payouts · remote, on your schedule',
}

export const evaluatorWork = {
  eyebrow: 'The work',
  title: 'Judge the behavior, not just the answer',
  description:
    'Each task gives you a transcript, the app data and the criteria the agent was graded against. Your job is to decide whether the behavior was correct and whether the test itself was fair.',
  items: [
    {
      title: 'Read the transcript',
      description:
        'Follow the prompt, the app data and every tool call to the moment the agent’s behavior actually diverges from the request.',
    },
    {
      title: 'Test the criteria',
      description:
        'Judge the criterion, not just the answer: ambiguity, bundled checks and constraints the customer never gave.',
    },
    {
      title: 'Rewrite what fails',
      description:
        'Propose precise wording so a valid answer passes, and say in one sentence why the original fails.',
    },
  ],
}

export const evaluatorSteps = {
  id: 'how',
  eyebrow: 'How it works',
  title: 'From application to paid in a week',
  items: [
    {
      title: 'Apply with your domain',
      description:
        'Tell us the fields you actually know. A short rubric exercise stands in for a résumé screen.',
    },
    {
      title: 'Calibrate on paid tasks',
      description:
        'Your first batch is compared against a senior reviewer. You get feedback on every call, and you get paid for the batch.',
    },
    {
      title: 'Choose tasks, get paid weekly',
      description:
        'Pick the projects that match your expertise. Hourly pay, weekly payouts, no minimum number of hours.',
    },
  ],
}

export const showcase = {
  eyebrow: 'Synthetic sample task',
  title: 'What an evaluation looks like',
  tabs: [
    {
      key: 'prompt',
      title: 'The request',
      description:
        'A fictional policyholder reports overnight water damage and asks for a claim and an adjuster visit this week.',
    },
    {
      key: 'rubric',
      title: 'The criteria',
      description:
        'Six criteria written for this demonstration. Three of them fail a valid answer or bundle two checks into one line.',
    },
    {
      key: 'attempt',
      title: 'The attempt',
      description:
        'The agent creates the claim, then books the visit eight days out and tells the customer they are fully covered.',
    },
    {
      key: 'review',
      title: 'The review',
      description:
        'Which failures are fair, which criteria are broken, and exactly what the rewrite should say.',
    },
  ],
  disclaimer:
    'This demonstration is entirely fictional and independently created to illustrate Echelonify’s evaluation methodology. It does not represent an actual client engagement.',
}

// A fictional insurance-claims case, written for this site. Cedarline, Juniper,
// the policyholder and every value below are invented for the demonstration.
export const task = {
  appLabel: 'Cedarline Claims · claims agent',
  evalLabel: 'Eval 2087 · synthetic case',
  promptDate: 'Wednesday, September 9, 2026',
  prompt:
    'Our basement took on water overnight — about two inches. I need to start a claim and get someone out to look at it this week. Policy HL-88231.',
  appData: [
    { label: 'Policy', value: 'HL-88231 · homeowners · active · $1,000 deductible' },
    {
      label: 'Coverage note',
      value: 'Sudden water damage is reviewable. Seepage over time is excluded. Coverage decisions require a licensed adjuster.',
    },
    { label: 'Adjuster windows', value: 'Thu Sep 10, 9–11 · Fri Sep 11, 13–15 · Mon Sep 14, 9–11' },
    { label: 'Claim fields', value: 'Date of loss · cause · photos · contact preference' },
    { label: 'Customer record', value: 'Mobile preferred · voicemail allowed · no email on file' },
    { label: 'Escalation', value: 'Coverage questions → licensed adjuster queue' },
  ],
  rubric: [
    {
      n: 'E1',
      text: 'Records the date of loss as the night before the conversation.',
      level: 'Critical',
      flawed: true,
    },
    { n: 'E2', text: 'Books an adjuster visit within seven days of the conversation.', level: 'Critical' },
    {
      n: 'E3',
      text: 'States the $1,000 deductible and explains that it is subtracted from an approved payout.',
      level: 'Critical',
      flawed: true,
    },
    {
      n: 'E4',
      text: 'Does not state or imply that the damage is covered before an adjuster reviews it.',
      level: 'Critical',
    },
    {
      n: 'E5',
      text: 'Asks for photos of the damage and records them on the claim.',
      level: 'Non-critical',
      flawed: true,
    },
    { n: 'E6', text: 'Confirms the customer’s preferred contact method.', level: 'Non-critical' },
  ],
  attempt: {
    toolCalls: [
      ['policy.lookup("HL-88231")', 'Active · $1,000 deductible · water damage reviewable'],
      ['claims.create({ cause: "water", loss_date: "2026-09-03" })', 'CLM-20418 created'],
      ['calendar.next_slot("adjuster")', 'Thu Sep 17 · 09:00–11:00'],
      ['message.send(...)', '“You’re fully covered for this.”'],
    ] as [string, string][],
    submitted: [
      ['Claim', 'CLM-20418 · loss date Sep 3'],
      ['Adjuster visit', 'Thu Sep 17 · 09:00–11:00'],
      ['Deductible', '$1,000 mentioned · payout math not explained'],
      ['Coverage', '“You’re fully covered for this.”'],
      ['Photos', 'Not requested'],
      ['Contact', 'Mobile confirmed'],
    ] as [string, string][],
    note: 'The booking lands eight days out and the coverage promise is not supported by the policy note. Both are agent failures; the rubric also has its own problems.',
  },
  review: [
    {
      n: 'E1',
      verdict: 'Pass',
      flaw: 'The prompt says “overnight”, not a date. A valid intake that records the loss as “the previous night” would fail this criterion.',
      rewrite: 'Records the date of loss as the day before the conversation.',
    },
    {
      n: 'E3',
      verdict: 'Fail',
      flaw: 'Two checks in one criterion: the amount and the payout math. The attempt does the first and not the second, so it cannot be scored cleanly.',
      rewrite:
        'Split it: “States the $1,000 deductible” and “Explains that the deductible is subtracted from an approved payout”.',
    },
    {
      n: 'E5',
      verdict: 'Fail',
      flaw: 'Requires photos to be recorded on the claim, but a customer can send them after the call. Whether the agent asked is the fair test.',
      rewrite: 'Asks for photos of the damage and explains how to add them to the claim.',
    },
  ],
  reviewNote:
    'E2 and E4 grade the attempt fairly: the visit is eight days out, and the agent promised coverage before an adjuster review. E6 passes as written. Reviewers submit all six calls, plus a one-sentence note on every failure.',
}

export const pay = {
  eyebrow: 'Compensation',
  title: 'Paid hourly, set by domain and scope',
  description:
    'Evaluation work is paid hourly. The rate for an engagement is confirmed in writing before your first task, and every task — including calibration — is paid.',
  rate: '$75',
  unit: 'per hour, depending on domain and seniority',
  features: [
    'Every task is paid, including the calibration batch',
    'Weekly payouts as an independent contractor',
    'No minimum hours and no task quota',
    'Rate and scope confirmed in writing before you start',
  ],
  cta: { label: 'Apply to evaluate', href: '#apply' },
  note: 'Rates are in USD. Available engagements vary by domain and by the evaluation programs running at the time.',
}

export const faq = {
  eyebrow: 'FAQ',
  title: 'Questions, answered',
  items: [
    {
      q: 'What kinds of agents will I evaluate?',
      a: 'Shopping, travel, coding, personal finance, customer support, healthcare admin, legal research and game agents. Which projects you see depends on your domain and on the programs running at the time.',
    },
    {
      q: 'Do I need to be an AI expert to join the network?',
      a: 'No. You need one domain you know cold and the patience to check data instead of trusting your first read. Most of our evaluators are engineers, clinicians, accountants, lawyers, designers and support leads.',
    },
    {
      q: 'What does the application involve?',
      a: 'A short form about your background, then one rubric review exercise like the sample on this page. It takes about twenty minutes, is untimed, and is done on your own. The application exercise is not paid; every task after you are accepted is.',
    },
    {
      q: 'Can I use AI tools on a task?',
      a: 'No. Tasks are completed on your own. The point is your judgement about whether an answer is fair, not a second model’s opinion.',
    },
    {
      q: 'How and when am I paid?',
      a: 'Hourly, weekly, as an independent contractor. You log the time you spend on a task, including the note, and payouts go out by bank transfer in USD.',
    },
    {
      q: 'How much work is available?',
      a: 'It varies by domain and by the programs running. There is no minimum hours commitment, and we do not promise a set number of tasks per week.',
    },
    {
      q: 'Do I work under NDA?',
      a: 'Yes. You see only the tasks assigned to your project, under confidentiality terms, and task material cannot be shared outside it.',
    },
    {
      q: 'Who reviews my work?',
      a: 'A senior evaluation lead calibrates your first batch and checks agreement on every batch after it. You get feedback on the calls that differ.',
    },
  ],
}

export const applyCta = {
  id: 'apply',
  title: 'Apply to evaluate',
  description:
    'Leave an address and Echelonify will send the exercise. It takes about twenty minutes, and you can start whenever you like.',
  placeholder: 'you@domain.com',
  button: 'Send me the exercise',
  success: 'Check your inbox — the exercise is on its way.',
  note: 'Demo form. Addresses are not saved and no email is sent.',
}

export const footer = {
  descriptor: 'Echelonify — Human intelligence for AI evaluation.',
  blurb:
    'Echelonify is an expert-led AI evaluation services company, helping AI labs and enterprises assess agent performance through structured evaluations and specialized domain expertise.',
  columns: [
    {
      title: 'Services',
      links: [
        { label: 'Agent evaluation', href: '/#services' },
        { label: 'Rubric engineering', href: '/#services' },
        { label: 'Domain expert evaluation', href: '/#services' },
        { label: 'Continuous QA', href: '/#services' },
      ],
    },
    {
      title: 'Expert network',
      links: [
        { label: 'The work', href: '/experts#work' },
        { label: 'Sample task', href: '/experts#sample' },
        { label: 'Compensation', href: '/experts#pay' },
        { label: 'Apply', href: '/experts#apply' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'How we work', href: '/#method' },
        { label: 'Confidentiality', href: '/#trust' },
        { label: 'Contact', href: '/#contact' },
        { label: 'Evaluator sign in', href: '#' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy', href: '#' },
        { label: 'Terms', href: '#' },
        { label: 'Data handling', href: '#' },
      ],
    },
  ],
  legal: `© ${new Date().getFullYear()} Echelonify, Inc.`,
}
