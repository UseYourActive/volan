import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { json, order, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import OrderPage from './order-page';

describe('OrderPage', () => {
  let sure: boolean;
  const show = async (answered = true) => {
    TestBed.configureTestingModule({
      providers: [surroundings, { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(sure) }) } }],
    });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('orderId', order().orderId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const cancel = async () => {
      page.querySelector('button')?.click();
      await settled(fixture);
    };
    return { fixture, page, cancel };
  };
  beforeEach(() => (sure = true));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the order that belongs to the address, also when the answer of the one before comes late', async () => {
    let late = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (late = done)), json(order({ orderId: 'b', totalCents: 200 })));
    const { fixture, page } = await show(false);
    fixture.componentRef.setInput('orderId', 'b');
    fixture.detectChanges();
    late(json(order({ totalCents: 100 })));
    await settled(fixture);
    expect(page.textContent).toContain('€2.00');
    expect(page.textContent).not.toContain('€1.00');
  });

  it('cancels only after a clear yes', async () => {
    sure = false;
    const asked = server(json(order()));
    const { page, cancel } = await show();
    await cancel();
    expect(asked).toHaveLength(1);
    expect(page.textContent).toContain('Placed');
  });

  it('shows the cancelled order without asking again', async () => {
    const asked = server(json(order()), json(order({ status: 'CANCELLED' })));
    const { page, cancel } = await show();
    await cancel();
    expect(asked[1]?.method).toBe('POST');
    expect(page.textContent).toContain('The order is cancelled.');
    expect(page.querySelector('button')).toBeNull();
  });

  it('keeps the order on the page when cancelling is refused', async () => {
    server(json(order()), json({ code: 'CANCELLATION_SWITCHED_OFF' }, 409));
    const { page, cancel } = await show();
    await cancel();
    expect(page.textContent).toContain('Orders cannot be cancelled at the moment.');
    expect(page.textContent).toContain('TEA-0001');
  });
});
