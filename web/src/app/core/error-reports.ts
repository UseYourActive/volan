import { ErrorHandler, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { ApiProblem } from './api/api';

/** A page that fails in a circle must not fill the logs. */
const MOST = 5;
const ERROR = 17;

/**
 * An error in the browser of a customer is as real as one on the server, but nobody sees it. It is sent to where the
 * services write their logs, and the same alarm hears it. Neither the name of the person nor what they typed goes along.
 */
@Injectable()
export class ErrorReports implements ErrorHandler {
  private readonly router = inject(Router);
  private sent = 0;

  handleError(error: unknown): void {
    console.error(error);
    if (error instanceof ApiProblem || this.sent >= MOST) return; // the server knows its own problems
    this.sent++;
    const { name, message, stack } = error instanceof Error ? error : new Error(String(error));
    const page = this.router.url.split('?')[0]?.replace(/[0-9a-f-]{36}/g, '{id}') ?? '';
    const text = (value: string) => ({ stringValue: value.slice(0, 1500) });
    const record = {
      severityNumber: ERROR,
      severityText: 'ERROR',
      body: text(`${name}: ${message}`),
      attributes: [
        { key: 'page', value: text(page) },
        { key: 'exception.stacktrace', value: text(stack ?? '') },
      ],
    };
    fetch('error-report', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceLogs: [{ scopeLogs: [{ logRecords: [record] }] }] }),
    }).catch(() => undefined); // without a connection there is nobody to tell
  }
}
