import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { loadSettings } from './app/core/settings';
import { languageOf } from './app/core/texts/language';

loadSettings()
  .then((settings) => bootstrapApplication(App, appConfig(settings)))
  .catch((error: unknown) => {
    // Nothing of the application runs yet, so this text is written by hand
    document.body.textContent = languageOf(navigator.languages).doesNotStart;
    console.error(error);
  });
