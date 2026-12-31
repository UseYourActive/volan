import {
  type ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { routes } from './app.routes';
import { ErrorReports } from './core/error-reports';
import { SETTINGS, type Settings } from './core/settings';
import { SignIn } from './core/sign-in/sign-in';

export const appConfig = (settings: Settings): ApplicationConfig => ({
  providers: [
    { provide: SETTINGS, useValue: settings },
    { provide: ErrorHandler, useClass: ErrorReports },
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(SignIn).start()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      // After a deploy an open page asks for parts that no longer exist. Loading it again brings the new version.
      withNavigationErrorHandler(({ error, url }) => {
        if (/dynamically imported module|importing a module script/i.test(String(error)))
          location.assign(document.baseURI + url.slice(1));
      }),
    ),
  ],
});
