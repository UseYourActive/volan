import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ApiProblem } from './api/api';
import { ErrorReports } from './error-reports';

describe('ErrorReports', () => {
  let bodies: string[];

  beforeEach(() => {
    bodies = [];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', (_: string, { body }: { body: string }) => {
      bodies.push(body);
      return Promise.reject(new Error('no connection'));
    });
    const url = '/orders/7b0d6c1e-1111-4222-8333-444455556666?name=Anna';
    TestBed.configureTestingModule({ providers: [ErrorReports, { provide: Router, useValue: { url } }] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends the error without what belongs to the person', () => {
    TestBed.inject(ErrorReports).handleError(new TypeError('x is undefined'));
    expect(bodies[0]).toContain('TypeError: x is undefined');
    expect(bodies[0]).toContain('/orders/{id}');
    expect(bodies[0]).not.toMatch(/Anna|7b0d6c1e/);
  });

  it('a page that fails in a circle is quiet after a while', () => {
    const reports = TestBed.inject(ErrorReports);
    for (let i = 0; i < 50; i++) reports.handleError('again');
    expect(bodies).toHaveLength(5);
  });

  it('what the server refused is known there already', () => {
    TestBed.inject(ErrorReports).handleError(new ApiProblem('ORDER_NOT_FOUND'));
    expect(bodies).toEqual([]);
  });
});
