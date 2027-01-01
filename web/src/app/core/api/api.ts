import { inject, Injectable, signal } from '@angular/core';
import createClient, { type Middleware } from 'openapi-fetch';
import type { components, operations, paths } from './generated/garage-v1';
import { SignIn } from '../sign-in/sign-in';

export type Car = components['schemas']['Car'];
export type CarDetails = components['schemas']['CarDetails'];
export type CostKind = components['schemas']['CostKind'];
export type Costs = components['schemas']['Costs'];
export type Deadline = components['schemas']['Deadline'];
export type Deadlines = components['schemas']['Deadlines'];
export type Expense = components['schemas']['Expense'];
export type ExpenseDetails = components['schemas']['ExpenseDetails'];
export type ExpenseKind = components['schemas']['ExpenseKind'];
export type ExpensePage = components['schemas']['ExpensePage'];
export type Fill = components['schemas']['Fill'];
export type FillDetails = components['schemas']['FillDetails'];
export type FillPage = components['schemas']['FillPage'];
export type Fuel = components['schemas']['Fuel'];
export type InspectionResult = components['schemas']['InspectionResult'];
export type Paper = components['schemas']['Paper'];
export type PaperDetails = components['schemas']['PaperDetails'];
export type PaperKind = components['schemas']['PaperKind'];
/** A part of an insurance or a tax. */
export type Payment = components['schemas']['Payment'];
export type PaperProposal = components['schemas']['PaperProposal'];
export type Reminder = components['schemas']['Reminder'];
/** What the service needs to know before it proposes the days and the price of a paper. */
export type ProposalQuestion = operations['proposePaper']['parameters']['query'];
export type VignetteSort = components['schemas']['VignetteSort'];
type Problem = components['schemas']['Problem'];

const PATIENCE = 15_000;
/** A change of a car itself or its archiving, of a paper or of one of its parts. Each can change what the person is reminded of. */
const CHANGES_DEADLINES = /^\/garage\/v1\/cars\/[^/]+(\/(papers|archive)(\/.*)?)?$/;

/** Why a call did not work. Its code decides the text; the words of the server are never shown. */
export class ApiProblem extends Error {
  constructor(
    readonly code: string,
    readonly requestId = '',
  ) {
    super(requestId ? `${code} (${requestId})` : code);
    this.name = 'ApiProblem';
  }
}

/** The only way to the server. Addresses, questions and answers have the types of the contracts. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly signIn = inject(SignIn);

  private readonly changes = signal(0);
  /** How often a car or a paper was changed here: what was read about deadlines before the last change can be old. */
  readonly deadlineChanges = this.changes.asReadonly();

  private client<P extends object>() {
    const client = createClient<P>({ baseUrl: location.origin, fetch: (request) => this.send(request) });
    client.use(this.token);
    return client;
  }

  private readonly token: Middleware = {
    onRequest: async ({ request }) => {
      const token = await this.signIn.tokenForCall();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      return request;
    },
    onResponse: ({ request, response }) => {
      if (response.status === 401) this.signIn.expire();
      if (response.ok && request.method !== 'GET' && CHANGES_DEADLINES.test(new URL(request.url).pathname))
        this.changes.update((count) => count + 1);
    },
  };

  // After the token above: a field is made in the order it is written
  readonly garage = this.client<paths>();

  /** A call without an answer ends after a while, and a lost connection has the form of every other problem. */
  private async send(request: Request): Promise<Response> {
    try {
      return await fetch(request, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(PATIENCE)]) });
    } catch (error) {
      if (request.signal.aborted) throw error; // the page asked for something else meanwhile
      throw new ApiProblem('NO_CONNECTION');
    }
  }
}

/** The answer itself, or an ApiProblem. */
export async function answer<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call;
  if (response.ok) return data as T;
  const { code, requestId } = (error ?? {}) as Partial<Problem>;
  throw new ApiProblem(
    code ?? (response.status >= 500 ? 'SYSTEM_UNAVAILABLE' : 'UNKNOWN'),
    requestId ?? response.headers.get('X-Request-Id') ?? '',
  );
}
