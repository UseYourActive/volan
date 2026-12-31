import { TestBed } from '@angular/core/testing';
import { json, order, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import OrdersPage from './orders-page';

describe('OrdersPage', () => {
  const show = () => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(OrdersPage);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      page,
      click: (text: string) => [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text))?.click(),
    };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('says that something is coming until the server said what there is', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page } = show();
    expect(page.textContent).toContain('Loading your orders');
    expect(page.textContent).not.toContain('no orders yet');
    reply(json({ orders: [] }));
    await settled(fixture);
    expect(page.textContent).toContain('You have no orders yet');
  });

  it('a failure never looks like an empty list', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE', detail: 'java.lang' }, 503), json({ orders: [order()] }));
    const { fixture, page, click } = show();
    await settled(fixture);
    expect(page.textContent).toContain('not available right now');
    expect(page.textContent).not.toMatch(/no orders yet|java/);
    click('Try again');
    await settled(fixture);
    expect(page.textContent).toContain('1 order');
    expect(page.textContent).toContain('€9.98');
  });

  it('adds the next page below, and offers no more after the last', async () => {
    const asked = server(
      json({ orders: [order()], nextAfter: 7 }),
      json({ orders: [order({ orderId: 'b', status: 'SHIPPED' })] }),
    );
    const { fixture, page, click } = show();
    await settled(fixture);
    click('Show more');
    await settled(fixture);
    expect(asked[1]?.url).toContain('after=7');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.textContent).toContain('Shipped');
    expect(page.textContent).not.toContain('Show more');
  });
});
