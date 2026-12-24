import { test, expect } from '@playwright/test';

test.describe('AccrediSaaS Production Fail-Closed Security & Auth Flows', () => {
  test('Public health endpoint responds OK', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
  });

  test('Anonymous requests to protected API routes fail closed with 401', async ({ request }) => {
    const sarRes = await request.post('/api/ai/sar-draft', {
      data: { targetCriterion: 'C1' },
    });
    expect(sarRes.status()).toBe(401);

    const readyRes = await request.post('/api/ai/readiness', {
      data: { question: 'Score summary' },
    });
    expect(readyRes.status()).toBe(401);
  });

  test('Unauthenticated visitors to private routes redirect cleanly to /auth/login', async ({ page }) => {
    for (const protectedPath of ['/dashboard', '/faculty', '/criterion1', '/sar', '/ai', '/import']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/auth\/login/);
    }
  });

  test('Public registration page never allows selecting privileged institutional roles', async ({ page }) => {
    await page.goto('/auth/register');
    const html = await page.content();
    expect(html).not.toContain('college_admin');
    expect(html).not.toContain('nba_coordinator');
    expect(html).not.toContain('super_admin');
  });
});
