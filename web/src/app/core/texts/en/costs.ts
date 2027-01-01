export const texts = {
  costs: {
    title: 'What the car costs',
    times: 'Which time is shown',
    time: { months: 'Last 12 months', thisYear: 'This year', lastYear: 'Last year', everything: 'Everything' },
    loading: 'Loading the costs',
    /** Below the sum, which stands for the time that was chosen. */
    within: {
      months: 'in the last 12 months',
      year: (year: string) => `in ${year}`,
      everything: 'in all',
    },
    perKilometre: (price: string) => `${price} for each kilometre`,
    over: (kilometres: string) => `Over ${kilometres}`,
    noKilometres:
      'The cost for each kilometre needs two different readings of the kilometres in this time. Note them with a fill, an expense or an inspection.',
    noKilometresArchived:
      'The cost for each kilometre is not known: there are no two different readings of the kilometres in this time.',
    byKind: 'By kind',
    byMonth: 'By month',
    most: (price: string, month: string) => `Most: ${price} in ${month}`,
    kind: 'Kind',
    month: 'Month',
    amount: 'Amount',
    fuel: 'Fuel',
    empty: 'Nothing was paid in this time. Choose another time, or note a fill or an expense.',
    emptyEverything: 'Nothing was paid yet. Note a fill or an expense, or add a paper with its price.',
    emptyArchived: 'This car has no costs in this time.',
  },
};
