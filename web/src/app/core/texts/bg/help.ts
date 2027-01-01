import type { Same } from '../same';
import type * as en from '../en/help';

export const texts: Same<typeof en.texts> = {
  homeScreen: {
    title: 'Сложете Volan на началния екран',
    intro: 'Така на iPhone Volan се отваря като приложение, без лентата на браузъра:',
    steps: [
      'Отворете тази страница в Safari.',
      'Докоснете бутона за споделяне – квадрат със стрелка нагоре. Ако не го виждате, първо докоснете трите точки.',
      'Изберете добавяне към началния екран (Add to Home Screen). Може да е по-надолу в списъка.',
      'Ако виждате „Open as Web App“, оставете го включено. После докоснете бутона за добавяне (Add).',
    ],
  },
};
