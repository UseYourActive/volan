export const texts = {
  deadlines: {
    title: 'What ends next',
    /** In the menu: it fits a phone (D1.3). */
    menu: 'What ends next',
    loading: 'Loading what ends next',
    noCars: 'There is no car in your list. Add one and then its papers, and you see here what ends next.',
    noPapers: 'There are no papers yet. Open a car and add the one you have at hand.',
    /** There are papers, but none of them has to be thought of, such as a tax that is paid. */
    nothingDue: 'Nothing ends and no payment is due.',
    nothingSoon: 'Nothing ends within 30 days.',
    ends: 'Ends',
    of: (kind: string, car: string) => `${kind}, ${car}`,
    missing: 'Missing papers',
    notAdded: (kinds: string[]) => `Not added yet: ${kinds.join(', ')}`,
    nothingMissing: 'Nothing is missing',
    /** The large number, @param days from today to the last day; below 0 it has passed */
    number: (days: number) => {
      if (days === 0) return 'Today';
      return Math.abs(days) === 1 ? '1 day' : `${Math.abs(days)} days`;
    },
    /** What the large number counts to, or since when. */
    until: {
      INSURANCE: 'until the insurance ends',
      INSPECTION: 'until the inspection ends',
      VIGNETTE: 'until the vignette ends',
      TAX: 'until the last day to pay the tax',
    },
    lastDay: {
      INSURANCE: 'is the last day of the insurance',
      INSPECTION: 'is the last day of the inspection',
      VIGNETTE: 'is the last day of the vignette',
      TAX: 'is the last day to pay the tax',
    },
    since: {
      INSURANCE: 'since the insurance ended',
      INSPECTION: 'since the inspection ended',
      VIGNETTE: 'since the vignette ended',
      TAX: 'since the last day to pay the tax',
    },
    ended: (days: number) => (days === 1 ? 'Ended yesterday' : `Ended ${days} days ago`),
    soon: (days: number) => {
      if (days === 0) return 'Soon, today';
      return days === 1 ? 'Soon, tomorrow' : `Soon, in ${days} days`;
    },
    later: (days: number) => `In ${days} days`,
    /** A part of an insurance or a tax that is not paid; no other kind has any. */
    payment: {
      due: 'Payment due',
      overdue: (days: number) => (days === 1 ? 'Overdue since yesterday' : `Overdue for ${days} days`),
      until: {
        INSURANCE: 'until a payment for the insurance is due',
        TAX: 'until a payment for the tax is due',
      },
      lastDay: {
        INSURANCE: 'a payment for the insurance is due',
        TAX: 'a payment for the tax is due',
      },
      since: {
        INSURANCE: 'since a payment for the insurance was due',
        TAX: 'since a payment for the tax was due',
      },
    },
  },
};
