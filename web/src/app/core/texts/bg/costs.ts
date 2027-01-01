import type { Same } from '../same';
import type * as en from '../en/costs';

export const texts: Same<typeof en.texts> = {
  costs: {
    title: 'Колко струва колата',
    times: 'Кой период се показва',
    time: {
      months: 'Последните 12 месеца',
      thisYear: 'Тази година',
      lastYear: 'Миналата година',
      everything: 'Всичко',
    },
    loading: 'Разходите се зареждат',
    within: { months: 'за последните 12 месеца', year: (year) => `за ${year} г.`, everything: 'общо' },
    perKilometre: (price) => `${price} на километър`,
    over: (kilometres) => `За ${kilometres}`,
    noKilometres:
      'За цената на километър са нужни две различни показания на километража в този период. Запишете ги при зареждане, разход или преглед.',
    noKilometresArchived:
      'Цената на километър не е известна: в този период няма две различни показания на километража.',
    byKind: 'По вид',
    byMonth: 'По месеци',
    most: (price, month) => `Най-много: ${price} през ${month}`,
    kind: 'Вид',
    month: 'Месец',
    amount: 'Сума',
    fuel: 'Гориво',
    empty: 'В този период няма платено. Изберете друг период или запишете зареждане или разход.',
    emptyEverything: 'Още няма платено. Запишете зареждане или разход, или добавете документ с цената му.',
    emptyArchived: 'Тази кола няма разходи в този период.',
  },
};
