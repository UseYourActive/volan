export const texts = {
  paperKinds: { INSURANCE: 'Insurance', INSPECTION: 'Inspection', VIGNETTE: 'Vignette', TAX: 'Tax' },
  vignetteSorts: { DAY: 'Day', WEEKEND: 'Weekend', WEEK: 'Week', MONTH: 'Month', QUARTER: 'Quarter', YEAR: 'Year' },
  inspectionResults: { PASSED: 'Passed', FAILED: 'Failed', NOT_YET_INSPECTED: 'New car, not inspected yet' },
  papers: {
    title: 'Papers',
    loading: 'Loading the papers',
    empty: 'There are no papers yet. Add the one you have at hand.',
    emptyArchived: 'This car has no papers.',
    none: 'Not added yet',
    add: {
      INSURANCE: 'Add an insurance',
      INSPECTION: 'Add an inspection',
      VIGNETTE: 'Add a vignette',
      TAX: 'Add a tax',
    },
    renew: {
      INSURANCE: 'Renew the insurance',
      INSPECTION: 'Renew the inspection',
      VIGNETTE: 'Renew the vignette',
      TAX: 'Add the next tax',
    },
    /** @param days from today to the last day; below 0 it has passed */
    ends: (days: number, date: string) => {
      if (days === 0) return `Ends today, on ${date}`;
      if (days === 1) return `Ends tomorrow, on ${date}`;
      if (days === -1) return `Ended yesterday, on ${date}`;
      return days > 0 ? `Ends in ${days} days, on ${date}` : `Ended ${-days} days ago, on ${date}`;
    },
    begins: (date: string) => `Begins on ${date}`,
    earlier: (count: number) => `Earlier papers (${count})`,
    paper: 'Paper',
    price: 'Price',
    named: (kind: string, first: string, last: string) => `${kind}, ${first} to ${last}`,
    shown: (count: number) => (count === 1 ? '1 paper' : `${count} papers`),
    more: 'Show more',
  },
  newPaper: {
    title: 'Add a paper',
    choose: 'Choose what kind of paper it is.',
    add: 'Add the paper',
    adding: 'Adding the paper',
  },
  editPaper: {
    title: 'Change a paper',
    titles: {
      INSURANCE: 'Change the insurance',
      INSPECTION: 'Change the inspection',
      VIGNETTE: 'Change the vignette',
      TAX: 'Change the tax',
    },
    loading: 'Loading the paper',
    save: 'Save the changes',
    saving: 'Saving the changes',
    delete: 'Delete the paper',
    deleteTitle: 'Delete this paper?',
    deleteText: (paper: string) => `${paper}. It is deleted for good and cannot be brought back.`,
    keep: 'Keep it',
  },
  paperForm: {
    kind: 'Kind',
    more: 'More',
    waiting: 'Working it out',
    first: 'First day',
    firstMissing: 'Choose the first day.',
    last: 'Last day',
    lastHint: 'The last day to pay',
    lastMissing: 'Choose the last day.',
    lastTooEarly: (first: string) => `Choose ${first} or a later day.`,
    yearWrong: 'Write a year from 1900 to 9999.',
    price: 'Price in euro',
    priceHint: 'Such as 250.00',
    priceWrong: 'Write an amount from 0 to 100,000, such as 250.00.',
    note: 'Note',
    noteHint: 'Such as where you bought it',
    noteTooLong: 'Write at most 200 characters.',
    sort: 'Sort',
    sortMissing: 'Choose for how long the vignette is.',
    hour: 'Hour',
    hourHint: 'Empty: from midnight',
    weekend: (friday: string) => `A weekend vignette begins on a Friday: this one on ${friday}.`,
    vignetteAsked: 'Working out the days and the price',
    vignetteNotProposed:
      'The last day and the price could not be worked out. Type them as they are on the vignette, and check the first day.',
    vignetteNotCompared:
      'We could not check whether the last day and the price fit your change. They are as they were saved: check them.',
    result: 'Result',
    resultMissing: 'Choose the result of the inspection.',
    inspected: 'Day of the inspection',
    registered: 'First registered on',
    dayMissing: 'Choose the day.',
    next: 'Next inspection until',
    nextMissing: 'Choose until when the next inspection is due.',
    nextHint: 'The day on the protocol of the inspection counts.',
    nextHintWithoutYear: 'Add the year of the car, and this proposal is better.',
    nextHintNewCar: 'The first inspection is due three years after the first registration.',
    inspectionAsked: 'Working out the day of the next inspection',
    inspectionNotProposed: 'The day of the next inspection could not be worked out. Type it yourself.',
    inspectionNotCompared:
      'We could not check whether the day of the next inspection fits your change. It is as it was saved: check it.',
    inspectionNoteHint: 'Such as what has to be repaired',
    station: 'Station',
    stationHint: 'Where the inspection was done',
    stationTooLong: 'Write at most 80 characters.',
  },
};

/** What a person reads for a code of the contract. */
export const codes = {
  PAPER_NOT_FOUND: 'This paper does not exist.',
  PAPER_ENDS_BEFORE_IT_BEGINS: 'The last day is before the first day. Choose a later last day.',
  FAILED_INSPECTION_ENDS_THE_SAME_DAY:
    'A failed inspection ends on the day it was done. Choose the same day as the last day.',
  PAYMENT_NOT_FOUND: 'No part is due on this day.',
  PAYMENT_OUTSIDE_THE_PAPER: 'A part is due before the first day or after the last day. Choose a day between them.',
  PAPER_KIND_IS_FIXED: 'The kind of a paper cannot be changed. Delete the paper and add a new one.',
};
