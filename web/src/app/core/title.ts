import { inject } from '@angular/core';
import type { ActivatedRouteSnapshot } from '@angular/router';
import type { Texts } from './texts/en';
import { Language } from './texts/language';

/** The title of a page in the language of the person, with the name of the application. */
export const title =
  (of: (texts: Texts, route: ActivatedRouteSnapshot) => string) => (route: ActivatedRouteSnapshot) => {
    const texts = inject(Language).texts();
    return `${of(texts, route)} – ${texts.app.name}`;
  };
