// What the parts of the played garage share: days as the contract writes them, and the form of an answer.
import { randomUUID } from 'node:crypto';

/** The day in Bulgaria now, where the service reads its calendar. */
export const todayThere = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date());

/** A day that many days from now, as the contract writes it. */
export const day = (days) => new Date(Date.parse(todayThere()) + days * 86_400_000).toISOString().slice(0, 10);

export const isDay = (text) => /^(19|[2-9]\d)\d\d-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

export const between = (value, least, most) => Number.isInteger(value) && value >= least && value <= most;

export const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });

export const ok = (body, status = 200) => ({ status, type: 'application/json', body });
