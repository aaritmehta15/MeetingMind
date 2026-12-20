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
});
p.setDefaultTimeout(4500);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const requests = [];
p.on('request', (r) => {
  if (r.url().includes('/api/')) requests.push(r.url().split('/api/')[1]);
});
const click = (name) => p.getByRole('button', { name, exact: true }).click();
const shot = async (name) => {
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
  await p.getByText('Have an invite?').waitFor();
  await shot('welcome');
  await click('Try the demo');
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
  await click('Exit demo');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('mobile');
  await p.goto(base + '/#demo');
  await p.reload();
  await p.getByText('What’s left to test?').waitFor();
  await shot('mobile-demo');
  assert(
    requests.every((r) => r === 'status'),
    JSON.stringify(requests),
  );
  await click('Exit demo');
  await click('Have an invite?');
  await p.getByLabel('Username').fill('screentest');
  await p.getByLabel('Password').fill('sample-pass');
  await p.getByLabel('Invite code').fill('invalid-test-invite');
  await click('Create account');
  await p.getByRole('alert').waitFor();
  await p.getByLabel('Invite code').fill('test-invite');
  await click('Create account');
  await click('Start a meeting');
  await p.getByLabel('Meeting title').fill('Mobile review');
  await p.getByLabel('I have permission').check();
  await click('Record mic');
  await p.getByText(/Stop ·/).click();
  await click('Discard audio');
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
  await p.getByText('Send final report').waitFor();
  await shot('tasks');
  assert.deepEqual(errors, []);
  console.log('PASS');
} catch (e) {
  console.log(errors, (await p.locator('body').innerText()).slice(0, 900));
  throw e;
} finally {
  await browser.close();
}
