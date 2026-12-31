import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { json, order, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import NewOrderPage from './new-order-page';

describe('NewOrderPage', () => {
  const show = () => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(NewOrderPage);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const type = (at: number, text: string) => {
      const field = page.querySelectorAll('input')[at];
      if (!field) throw new Error(`no field ${at}`);
      field.value = text;
      field.dispatchEvent(new Event('input'));
    };
    const send = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const click = async (text: string) => {
      [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text))?.click();
      await settled(fixture);
    };
    return { page, type, send, click };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('sends nothing while the form is wrong', async () => {
    const asked = server();
    const { page, send } = show();
    await send();
    expect(asked).toHaveLength(0);
    expect(page.textContent).toContain('three capital letters');
  });

  it('sends every line and opens the new order', async () => {
    const asked = server(json(order({ orderId: 'new' }), 201));
    const { type, send, click } = show();
    type(0, 'TEA-0001');
    await click('Add a product');
    type(2, 'POT-0001');
    type(3, '4');
    await send();
    expect(await asked[0]?.json()).toEqual({
      items: [
        { sku: 'TEA-0001', quantity: 1 },
        { sku: 'POT-0001', quantity: 4 },
      ],
    });
    expect(TestBed.inject(Router).url).toBe('/orders/new');
  });

  it('takes a line away again', async () => {
    const { page, click } = show();
    await click('Add a product');
    expect(page.querySelectorAll('fieldset')).toHaveLength(2);
    await click('Remove product 2');
    expect(page.querySelectorAll('fieldset')).toHaveLength(1);
  });

  it('a second try has the same key, a changed order a new one', async () => {
    const asked = server(new TypeError('lost'), new TypeError('lost'), json({ code: 'ORDER_TOO_LARGE' }, 422));
    const { page, type, send } = show();
    type(0, 'TEA-0001');
    await send();
    await send();
    type(1, '2');
    await send();
    const keys = asked.map((r) => r.headers.get('Idempotency-Key'));
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(page.textContent).toContain('above the highest amount');
  });
});
