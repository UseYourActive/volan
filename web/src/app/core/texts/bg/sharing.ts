import type { Same } from '../same';
import type * as en from '../en/sharing';

export const texts: Same<typeof en.texts> = {};

export const codes: Same<typeof en.codes> = {
  ALREADY_SHARED: 'Тази кола вече е споделена с вас. Връзката все още важи за друг човек.',
  CAR_IS_YOURS: 'Тази кола е ваша. Изпратете връзката на човека, с когото я споделяте.',
  SHARE_CODE_NOT_FOUND: 'Тази връзка не е валидна или вече не важи. Поискайте нова от собственика на колата.',
  SHARE_NOT_FOUND: 'Това споделяне вече го няма.',
  TOO_MANY_SHARES:
    'Тази кола вече е споделена 10 пъти, заедно с връзките, които още никой не е използвал. Прекратете едно споделяне, за да добавите ново.',
};
