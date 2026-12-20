// Fictional transcript and hand-written findings. The demo never needs credentials.
const lines = [
  'Mira: Today we need a launch date for the Atlas mobile beta.',
  'Leo: The Android login issue is fixed. We still need accessibility testing on iOS.',
  'Mira: Let’s skip the public release this week. We agreed to launch an invite-only beta on June 18.',
  'Nina: I’ll send the beta invitations to our 50 pilot customers by June 16.',
  'Leo: I’ll finish the iOS accessibility checks by Friday.',
  'Mira: Who will cover support on launch day?',
  'Nina: That’s still open. Let’s decide at our next check-in.',
];
function finding(kind, text, line, owner = null, due = null) {
  return { kind, text, line, owner, due, quote: lines[line - 1] };
}
export const sample = {
  title: 'Atlas launch review',
  id: 'sample',
  text: lines.join('\n'),
  created_at: '2026-06-10T12:00:00',
  minutes: {
    items: [
      finding(
        'summary',
        'The Android login issue is fixed. Accessibility testing is still open on iOS.',
        2,
      ),
      finding(
        'decision',
        'Launch an invite-only beta on June 18 and hold the public release.',
        3,
      ),
      finding('action', 'Invite the 50 pilot customers', 4, 'Nina', 'June 16'),
      finding('action', 'Finish iOS accessibility checks', 5, 'Leo', 'Friday'),
      finding('question', 'Who will cover support on launch day?', 6),
    ],
  },
};
export const examples = [
  [
    'When is the beta launching?',
    'The invite-only beta launches on June 18.',
    3,
  ],
  [
    'Who sends the invitations?',
    'Nina will invite 50 pilot customers by June 16.',
    4,
  ],
  [
    'What’s left to test?',
    'Leo plans to finish the iOS accessibility checks by Friday.',
    5,
  ],
  [
    'Who owns launch support?',
    'No owner was confirmed. The team plans to decide at the next check-in.',
    7,
  ],
];
export const describe = (item) =>
  item.owner && !item.text.startsWith(item.owner + ' ')
    ? item.owner + ' — ' + item.text
    : item.text;
export const day = (m) =>
  new Date(m.created_at + 'Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
