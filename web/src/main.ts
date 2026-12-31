import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { loadSettings } from './app/core/settings';
import { firstLanguage, LANGUAGES } from './app/core/texts/language';

/** Until the first page is there. Angular puts the application in its place. */
function sayStarting(): void {
  const code = firstLanguage();
  document.documentElement.lang = code;
  const text = document.createElement('p');
  text.className = 'starting';
  text.role = 'status';
  text.textContent = LANGUAGES[code].starting;
  document.querySelector('app-root')?.replaceChildren(text);
}

Promise.resolve()
  .then(sayStarting)
  .then(loadSettings)
  .then((settings) => bootstrapApplication(App, appConfig(settings)))
  .catch((error: unknown) => {
    // Nothing of the application runs yet, so this text is written by hand
    const text = document.createElement('p');
    text.className = 'does-not-start';
    text.textContent = LANGUAGES[firstLanguage()].doesNotStart;
    document.body.replaceChildren(text);
    console.error(error);
  });
