// Small, hand-checked reading guides. Always import the original transcripts.
const files = import.meta.glob('../../demo_data/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const guides = [
  [
    '01',
    'Cloud migration',
    '10-10',
    'Graviton3 Karpenter autoscaling',
    [7, 'September AWS spending reached $142,480.'],
    [
      27,
      'Adopt Amazon EKS with Graviton3 and Karpenter instead of the three-year Savings Plan.',
    ],
    [
      51,
      'Publish the incident response runbook',
      'Devon Brooks',
      'October 13th',
    ],
    [
      53,
      'Present the revised Q4 budget and ROI model',
      'Marcus Vance',
      'October 18th',
    ],
  ],
  [
    '02',
    'Enterprise product launch',
    '10-11',
    'Safari SSO remediation',
    [7, 'Engineering closed 47 of 52 launch blockers.'],
    [19, 'Move general availability from November 3 to November 10.'],
    [
      45,
      'Schedule 25 webinars and publish Help Center documentation',
      'Karen Miller',
      'October 25th',
    ],
    [
      47,
      'Distribute the launch adjustment memo',
      'Samantha Reed',
      'October 11th',
    ],
  ],
  [
    '03',
    'Security incident review',
    '10-12',
    'Cloudflare Turnstile CAPTCHA',
    [7, 'Password reset traffic spiked to 45,000 requests per minute.'],
    [23, 'Approve Cloudflare rate limits and require URL normalization tests.'],
    [41, 'Submit the remediation evidence dossier', 'Zoe Chen', 'October 30th'],
    [
      43,
      'Conduct the security and credential management workshop',
      'Alexander Wright',
      'November 2nd',
    ],
  ],
  [
    '04',
    'Enterprise contract review',
    '10-13',
    'uptime service credit',
    [7, 'The customer reported 14,200 hours saved.'],
    [25, 'Include a 99.99% availability addendum and service credits.'],
    [
      31,
      'Send the data processing addendum to Apex counsel',
      'Rachel Moore',
      'October 23rd',
    ],
    [
      33,
      'Provision the Frankfurt staging tenant and deliver onboarding materials',
      'Jessica Lin',
      'October 24th',
    ],
  ],
  [
    '05',
    'AI copilot roadmap',
    '11-14',
    'TensorRT Triton FP8',
    [7, 'Time to first token increased to 840 ms under burst traffic.'],
    [
      15,
      'Move production copilot endpoints to TensorRT-LLM on Triton with FP8 quantization.',
    ],
    [
      21,
      'Submit the streaming fix with Cypress coverage',
      'Maya Lin',
      'November 21st',
    ],
    [
      25,
      'Document the benchmark evaluation in the internal whitepaper',
      'Dr. Aris Thorne',
      'November 24th',
    ],
  ],
  [
    '06',
    'EV battery · Architecture',
    '10-14',
    'active capacitive balancing',
    [
      7,
      'The team compared lithium iron phosphate and NMC cells for a 48-volt platform.',
    ],
    [98, 'Adopt a 13S4P NMC pack with active balancing at 50 kHz.'],
    [
      109,
      'Quantize the model and deliver the benchmark report',
      'Arhaan',
      'October 26, 2025',
    ],
    [
      111,
      'Integrate the scheduler, CAN bus and safety state machine',
      'Aarit',
      'October 28, 2025',
    ],
    [113, 'Submit the architecture dossier', 'Devanshu', 'October 30, 2025'],
  ],
  [
    '07',
    'EV battery · Bench testing',
    '11-18',
    'active capacitive balancing',
    [
      7,
      'Initial power-up revealed high-frequency noise on the balancing board.',
    ],
    [
      93,
      'Freeze hardware revision 1.2 and firmware version 1.4 for evaluation.',
    ],
    [
      103,
      'Complete the machine learning chapter and comparative plots',
      'Arhaan',
      'November 24, 2025',
    ],
    [
      105,
      'Tag the release and record the hardware demonstration',
      'Aarit',
      'November 25, 2025',
    ],
    [
      107,
      'Finish the defense deck and confirm the seminar hall equipment',
      'Devanshu',
      'November 26, 2025',
    ],
  ],
];
export const scenarios = guides.map(([id, title, date, query, ...rows]) => {
  const text = Object.entries(files)
    .find(([path]) => path.includes('/' + id + '_'))[1]
    .trim()
    .replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const items = rows.map(([line, text, owner, due], i) => ({
    kind: i === 0 ? 'summary' : i === 1 ? 'decision' : 'action',
    text,
    line,
    owner,
    due,
    quote: lines[line - 1],
  }));
  return {
    id: 'case-' + id,
    title,
    text,
    query,
    created_at: '2025-' + date + 'T12:00:00',
    minutes: { items },
  };
});
