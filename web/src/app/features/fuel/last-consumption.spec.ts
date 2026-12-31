import { TestBed } from '@angular/core/testing';
import { car, fill, json, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import { LastConsumption } from './last-consumption';

describe('LastConsumption', () => {
  const show = async ({ language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(LastConsumption);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const says = () => page.querySelector('p')?.textContent.replace(/\s/g, ' ');
    return { fixture, page, says };
  };
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['en', 'Last 6.2 l/100 km, on 14 December 2026'],
    ['bg', 'Последно 6,2 л/100 км, на 14 декември 2026 г.'],
  ])('says the newest one that is known, and leads to the fills: %s', async (language, text) => {
    server(json({ fills: [fill({ full: false }), fill({ filledOn: '2026-12-14', consumptionPer100Km: 6200 })] }));
    const { page, says } = await show({ language });
    expect(says()).toBe(text);
    expect(page.querySelector('a')?.getAttribute('href')).toBe(`/cars/${car().carId}/fuel`);
  });

  it.each([
    [[], 'No fills noted yet'],
    [[fill()], 'No consumption yet'],
  ])('says in words when there is none: %#', async (fills, text) => {
    server(json({ fills }));
    expect((await show()).says()).toBe(text);
  });

  it('says nothing about fills before the answer or after a failure, and can be repeated', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)), json({ fills: [] }));
    const { fixture, page, says } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the consumption');
    expect(page.querySelector('a')).not.toBeNull();
    expect(page.textContent).not.toMatch(/No fills|No consumption/);
    reply(json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    await settled(fixture);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('not available right now');
    expect(page.textContent).not.toMatch(/No fills|No consumption/);
    page.querySelector('button')?.click();
    await settled(fixture);
    expect(says()).toBe('No fills noted yet');
  });
});
