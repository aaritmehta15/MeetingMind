import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { join } from 'node:path';
const base = process.argv[2];
assert.equal(new URL(base).hostname, '127.0.0.1');
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});
const p = await browser.newPage({
  viewport: { width: 1360, height: 900 },
  colorScheme: 'light',
  reducedMotion: 'reduce',
});
p.setDefaultTimeout(7500);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const requests = [];
p.on('request', (r) => {
  if (r.url().includes('/api/')) requests.push(r.url().split('/api/')[1]);
});
const click = (name) => p.getByRole('button', { name, exact: true }).click();
const launch = (key) => p.locator('.launch').filter({ hasText: key }).click();
const leave = async () => {
  p.once('dialog', (dialog) => dialog.accept());
  await click('Exit');
  await p.locator('.entrance').waitFor();
};
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready);
  if (process.env.SCREENSHOTS)
    await p.screenshot({
      path: join(process.env.SCREENSHOTS, name + '.png'),
      fullPage: true,
    });
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth === window.innerWidth,
    ),
  );
};
try {
  await p.goto(base);
  await p.getByRole('heading', { name: 'Sign in' }).waitFor();
  await shot('welcome');
  await click('Toggle theme');
  await shot('dark-entry');
  await click('Toggle theme');
  await click('Browse sample meetings');
  await p.getByRole('heading', { name: 'Sample meetings' }).waitFor();
  await p.goBack();
  await p.locator('.entrance').waitFor();
  assert.doesNotMatch(
    await p.locator('body').innerText(),
    /test a feature|test parent-child|demo library|explore all demos|try live ai/i,
  );
  await click('Create account');
  await p.getByLabel('Invite code').waitFor();
  await shot('signup');
  await click('Try demo');
  await p.getByRole('heading', { name: 'Atlas launch review' }).waitFor();
  await p.goBack();
  await click('Continue as guest');
  await shot('guest');
  await click('Sign in');
  await p.getByRole('dialog').getByRole('button', { name: 'Try demo' }).click();
  await click('Home');
  await launch('Import file');
  await p.locator('input[type=file]').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Mira: We need to plan the meeting.'),
  });
  await p.waitForFunction(() =>
    document.querySelector('#meeting-text').value.includes('Mira'),
  );
  await click('Home');
  await p.locator('.resume').click();
  assert.match(
    await p.getByLabel('Transcript or notes').inputValue(),
    /plan the meeting/,
  );
  p.once('dialog', (d) => d.accept());
  await click('Discard draft');
  await click('Home');
  await click('Try demo');
  assert.equal(new URL(p.url()).hash, '#demo');
  await click('Who sends the invitations?');
  await shot('demo');
  await click('View line 4');
  await p.locator('#line-4.highlight').waitFor();
  await click('Recap');
  await p
    .getByRole('button', { name: 'Add task', exact: true })
    .first()
    .click();
  await click('Tasks 1');
  await click('Complete task');
  await p.getByRole('button', { name: /Atlas launch review/ }).click();
  await p.locator('#line-4.highlight').waitFor();
  await click('Follow-up');
  await p.getByLabel('Follow-up email').fill('Hello');
  await click('Finish meeting');
  await shot('wrapped');
  const dataLink = await p
    .getByRole('link', { name: 'Download meeting notes' })
    .getAttribute('href');
  const notes = decodeURIComponent(dataLink.split(',')[1]);
  assert(
    notes.includes('Hello') &&
      notes.includes('## Transcript') &&
      notes.includes('## Tasks'),
  );
  await click('Return to follow-up');
  assert.equal(await p.getByLabel('Follow-up email').inputValue(), 'Hello');
  await click('Tasks 0');
  await p.getByRole('button', { name: /Atlas launch/ }).click();
  await click('Follow-up');
  assert.equal(await p.getByLabel('Follow-up email').inputValue(), 'Hello');
  await leave();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('mobile');
  for (const width of [320, 768, 1024]) {
    await p.setViewportSize({ width, height: 840 });
    await shot('home-' + width);
    const button = await p
      .getByRole('button', { name: 'Try demo' })
      .boundingBox();
    assert(button && button.y + button.height < 500);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await click('Try demo');
  await p.getByRole('heading', { name: 'Atlas launch review' }).waitFor();
  await p.reload();
  await p.getByText('What’s left to test?').waitFor();
  await shot('mobile-demo');
  await click('Ask a question');
  assert(
    await p
      .locator('#questions')
      .evaluate((el) => el === document.activeElement),
  );
  assert(
    requests.every((r) => r === 'status'),
    JSON.stringify(requests),
  );
  await click('Meetings');
  await shot('mobile-demos');
  assert.equal(await p.locator('.library > section .meetingRow').count(), 8);
  await p.setViewportSize({ width: 1360, height: 900 });
  await shot('demos');
  await p.getByRole('button', { name: /Cloud migration/ }).click();
  await click('Search');
  await click('Find matches');
  await p.locator('.match').first().waitFor();
  await p.locator('.match summary').first().click();
  await p.locator('.match .hit').first().waitFor();
  await shot('rag');
  const match = p.locator('.match button').first();
  const line = (await match.textContent()).match(/\d+/)[0];
  await match.click();
  await p.locator('#line-' + line + '.highlight').waitFor();
  await click('Insights');
  await click('Analyze participation');
  await p.getByText(/labeled speakers/).waitFor();
  await p.getByText('Check a quote or calculation').click();
  await click('Show result');
  await p.getByText(/VERIFIED/).waitFor();
  await click('Recap');
  await p.getByText('Summarize part of this meeting').click();
  await p.getByText('Summarize excerpt', { exact: true }).waitFor();
  await p
    .getByRole('button', { name: 'Add task', exact: true })
    .first()
    .click();
  await click('Draft follow-up email');
  await shot('follow-up');
  await p.getByLabel('Subject', { exact: true }).fill('Team & budget');
  const gmail = new URL(
    await p.getByRole('link', { name: 'Open Gmail' }).getAttribute('href'),
  );
  assert.equal(gmail.hostname, 'mail.google.com');
  assert.equal(gmail.searchParams.get('su'), 'Team & budget');
  assert(gmail.searchParams.get('body').includes('Devon Brooks'));
  await click('Tasks 1');
  await click('Calendar');
  await p.locator('[name=start]').fill('2030-06-01T10:30');
  await p.evaluate(() => {
    window.open = (url) => {
      window.calendarUrl = url;
    };
  });
  await click('Open Google Calendar draft');
  const calendar = new URL(await p.evaluate(() => window.calendarUrl));
  assert.equal(calendar.hostname, 'calendar.google.com');
  assert(calendar.searchParams.get('text').includes('Devon Brooks'));
  assert(calendar.searchParams.get('dates').includes('/'));
  await click('Meetings');
  await click('Compare meetings');
  await click('Find matches');
  await p.locator('.match').nth(1).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('compare');
  assert(!requests.includes('guest/minutes'));
  await click('Ask about passages');
  await p.getByText('Check the bench evidence').waitFor();
  await p.getByRole('button', { name: /Bench testing .* Line/ }).waitFor();
  await click('All meetings');
  await p.getByRole('button', { name: /Bench testing/ }).click();
  await shot('mobile-recap');
  await p
    .getByRole('button', { name: 'Add task', exact: true })
    .first()
    .click();
  await click('Tasks 2');
  await shot('mobile-tasks');
  await p
    .getByRole('button', { name: 'Calendar', exact: true })
    .first()
    .click();
  assert.equal(await p.getByLabel('Confirm date').inputValue(), '2025-11-24');
  await click('Open Google Calendar draft');
  const deadline = new URL(await p.evaluate(() => window.calendarUrl));
  assert.equal(deadline.searchParams.get('dates'), '20251124/20251125');
  assert.equal(requests.filter((r) => r === 'guest/minutes').length, 1);
  assert(!requests.includes('guest/agent'));
  await click('Meetings');
  await p.getByRole('button', { name: /Cloud migration/ }).click();
  await p.getByLabel('Analyze participation, dates or numbers').check();
  await click('Who spoke the most?');
  await click('Ask');
  await p.getByText('Checked participation').waitFor();
  await p.locator('.answer summary').click();
  await p.getByText(/Meeting totals/).waitFor();
  assert.equal(requests.filter((r) => r === 'guest/agent').length, 1);
  await leave();
  await click('Continue as guest');
  await launch('Write notes');
  await p.getByLabel('Meeting title').fill('Budget follow-up');
  await p.getByLabel('Transcript or notes').fill('Jo: Prepare the estimate');
  await shot('guest-new');
  await click('Open without AI');
  await click('Transcript');
  await p.locator('#line-1').evaluate((row) => {
    const range = document.createRange();
    range.selectNodeContents(row.lastChild);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    row.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await p.getByLabel('Task from line 1').fill('Prepare the estimate');
  await click('Add task');
  await click('Tasks 1');
  await p
    .locator('.task')
    .getByText('Prepare the estimate', { exact: true })
    .waitFor();
  await p.getByRole('button', { name: /Budget follow-up/ }).click();
  await p.locator('#line-1.highlight').waitFor();
  await click('Follow-up');
  assert(
    (await p.getByLabel('Follow-up email').inputValue()).includes(
      'Prepare the estimate',
    ),
  );
  await leave();
  await click('Continue as guest');
  await launch('Write notes');
  await p
    .getByLabel('Transcript or notes')
    .fill('Mira: I will send the report by Friday.');
  await click('Create recap');
  await click('Add task');
  await p.getByLabel('Ask this meeting').fill('When is it due?');
  await click('Ask');
  await click('View line 1');
  await p.locator('#line-1.highlight').waitFor();
  assert.equal(requests.filter((r) => r === 'guest/minutes').length, 3);
  await click('Tasks 1');
  await click('Complete task');
  await leave();
  await click('Create account');
  await shot('mobile-signup');
  await p.getByLabel('Username').fill('screentest');
  await p.getByLabel('Password', { exact: true }).fill('sample-pass');
  await p.getByLabel('Invite code').fill('invalid-test-invite');
  await click('Create account');
  await p.getByRole('alert').waitFor();
  await p.getByLabel('Invite code').fill('test-invite');
  await click('Create account');
  await p.getByText('My workspace', { exact: true }).waitFor();
  await shot('private-home');
  const newTab = p.waitForEvent('popup');
  await click('Try demo');
  const atlas = await newTab;
  await atlas.getByRole('heading', { name: 'Atlas launch review' }).waitFor();
  await atlas.close();
  await p.getByText('My workspace', { exact: true }).waitFor();
  await launch('Record meeting');
  await p.getByLabel('Meeting title').fill('Mobile review');
  await p.getByLabel('I have permission').check();
  await click('Record mic');
  await p.getByText(/Stop .*0:0[1-9]/).waitFor();
  await p.getByText(/Stop ·/).click();
  await click('Transcribe');
  await p.waitForFunction(() =>
    document
      .querySelector('textarea[placeholder*="Paste"]')
      .value.includes('Friday'),
  );
  assert(requests.includes('audio'));
  await p
    .getByLabel('Transcript or notes')
    .fill('Mira: I will send the report by Friday.');
  await shot('capture');
  await click('Save & create recap');
  await click('Add task');
  await p.getByLabel('Ask this meeting').fill('When is the report due?');
  await click('Ask');
  await click('View line 1');
  await p.locator('#line-1.highlight').waitFor();
  await p.reload();
  await click('Tasks 1');
  await p.getByRole('button', { name: /Mobile review/ }).click();
  await p.locator('#line-1.highlight').waitFor();
  await click('Insights');
  await click('Analyze participation');
  await p.getByText(/1 labeled speaker/).waitFor();
  await click('Plan follow-up');
  assert(
    (await p.getByLabel('Agenda', { exact: true }).inputValue()).includes(
      'Mobile review',
    ),
  );
  await click('Tasks 1');
  await click('Complete task');
  await p.getByRole('button', { name: 'Reopen task' }).waitFor();
  await p.getByTitle('Edit task').click();
  await p.getByLabel('Task', { exact: true }).fill('Send final report');
  await click('Save changes');
  await p.locator('.task').getByText('Send final report').waitFor();
  await shot('tasks');
  p.once('dialog', (d) => d.accept());
  await click('Settings');
  await click('Sign out');
  await p.locator('.entrance').waitFor();
  await click('Try demo');
  await click('Sign in');
  const dialog = p.getByRole('dialog');
  await dialog.getByLabel('Username').fill('screentest');
  await dialog.getByLabel('Password', { exact: true }).fill('sample-pass');
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
  await p.getByText('My workspace', { exact: true }).waitFor();
  await p.getByRole('button', { name: /Mobile review/ }).waitFor();
  assert.equal(await p.getByText('Atlas launch review').count(), 0);
  assert.equal(new URL(p.url()).hash, '');
  assert.deepEqual(errors, []);
  console.log('PASS');
} catch (e) {
  console.log(errors, (await p.locator('body').innerText()).slice(0, 900));
  throw e;
} finally {
  await browser.close();
}
