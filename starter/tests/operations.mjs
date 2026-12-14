import assert from 'node:assert/strict';
import { join } from 'node:path';

export async function workflows(page, engine, check) {
  const wait = (selector) => page.locator(selector).first().waitFor();
  const click = (selector) => page.locator(selector).first().click();
  const close = async () => {
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  };
  const go = async (kind) => {
    await click('a[href="#' + kind + '"]');
    await wait('.record[data-action="' + kind + '"]');
  };
  const shot = async (label) => {
    if (process.env.NALIKA_SHOTS && engine.name() === 'chromium') {
      await page.mouse.move(2, 2);
      await page.screenshot({ path: join(process.env.NALIKA_SHOTS, label + '.png') });
    }
  };
  const save = async (text) => {
    const button = page.getByRole('button', { name: text, exact: true });
    const original = await button.elementHandle();
    await button.click();
    await page.waitForFunction((el) => !el.isConnected, original);
    await original.dispose();
    await wait('dialog .saved');
  };
  for (const kind of ['customers', 'inventory', 'tickets', 'returns']) {
    await go(kind);
    for (const width of [320, 390, 540, 700, 768, 1024, 1139, 1140, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await check(page);
      await click('[data-action=theme]:visible');
      await check(page);
      if ([320, 390, 1440].includes(width)) {
        await shot(kind + '-' + width);
        await click('button.record');
        await check(page, 'dialog[open]');
        await close();
      }
    }
    await page.fill('input[name=q]', 'unmatched test case');
    await click('[data-action=clear]');
    await wait('button.record');
  }
  console.log(engine.name(), 'four linked queues in both themes across nine widths passed');
  await page.setViewportSize({ width: 390, height: 844 });
  await go('tickets');
  await click('button.record[data-id="706"]');
  await check(page, 'dialog[open] [name=owner]');
  await page.selectOption('dialog [name=owner]', '1');
  await page.fill('textarea[name=note]', 'Return label ready.');
  await save('Save ticket');
  await wait('dialog .memo small');
  await click('[data-action=request-return]');
  await check(page, 'dialog [name=quantity]');
  await save('Request return');
  await check(page, 'dialog [name=disposition]');
  await shot('receive-phone');
  await save('Confirm receipt');
  await wait('dialog form:has([value=credit]) button[type=submit]');
  await page.setViewportSize({ width: 320, height: 820 });
  await check(page, 'dialog[open]');
  await save('Issue $78.00 credit');
  await wait('dialog .badge-Credited');
  await click('dialog [data-action=customers]');
  await check(page, 'dialog .related');
  assert((await page.locator('dialog').innerText()).includes('$78.00'));
  await close();
  await page.fill('input[name=q]', 'TKT-706');
  await wait('button.record[data-id="706"] .badge-Resolved');
  await click('button.record[data-id="706"]');
  assert.equal(await page.inputValue('[name=status]'), 'Resolved');
  await close();
  await go('inventory');
  await click('button.record[data-id="108"]');
  await check(page, 'dialog .related');
  assert((await page.locator('dialog').innerText()).includes('39 on hand'));
  await click('summary');
  await page.fill('input[name=stock]', '41');
  await page.fill('input[name=reason]', 'New delivery');
  await save('Save count');
  await wait('dialog .related');
  assert((await page.locator('dialog').innerText()).includes('41 on hand'));
  await close();
  await go('customers');
  await click('[data-action=new-customers]');
  await page.fill('dialog [name=name]', 'Sample & Co');
  await page.fill('dialog [name=contact]', 'Avery');
  await save('Add customer');
  await click('[data-action=customer-ticket]');
  await page.fill('dialog [name=subject]', 'Question about shipping');
  await page.fill('dialog [name=request]', 'What are the lead times?');
  await save('Open ticket');
  assert((await page.locator('dialog').innerText()).includes('Sample & Co'));
  await close();
  await click('a[href="#history"]');
  await click('.events [data-action=tickets]');
  await click('dialog [data-action=customers]');
  await click('dialog [data-action=customer-order]');
  await check(page, 'dialog [name=product]');
  assert.equal(await page.inputValue('dialog [name=customer]'), 'Sample & Co');
  assert.equal(await page.locator('#product-options option[value="Desk light"]').count(), 1);
  await page.fill('dialog [name=product]', 'Desk light');
  await page.fill('dialog [name=amount]', '78');
  await click('dialog [type=submit]');
  await wait('dialog [data-form=status]');
  assert((await page.locator('dialog').innerText()).includes('Sample & Co'));
  await close();
  await go('returns');
  await click('[data-action=new-returns]');
  await page.fill('dialog [name=orderId]', 'ORD-4183');
  await click('dialog [type=submit]');
  await wait('dialog [name=quantity]');
  assert.equal(await page.getAttribute('dialog [name=quantity]', 'max'), '1');
  await save('Request return');
  await click('summary');
  await save('Flag return');
  await wait('dialog form:has([value=clear]) button[type=submit]');
  await save('Clear flag');
  await wait('dialog form:has([value=receive]) button[type=submit]');
  await page.getByText('Decline return', { exact: true }).click();
  await save('Confirm decline');
  await wait('dialog .badge-Declined');
  await close();
  await click('a[href="#history"]');
  await click('.events [data-action=returns]');
  await wait('dialog .badge-Declined');
  await close();
  await go('returns');
  await page.reload();
  await wait('button.record');
  await click('[data-action=filter][data-id=Credited]');
  await wait('.record .badge-Credited');
  await click('button.record');
  await wait('dialog .badge-Credited');
  await close();
  console.log(
    engine.name(),
    'assigned case, partial receipt, stock, credit, new contact, flag and decline passed',
  );
}
