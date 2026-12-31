# Planning with Timefold

Written for Timefold 1.35. Look first at which edition has what you need: from version 2 on, parts such as the explanation of a score belong to the paid one.

## The model

- What the solver changes is a planning entity with few planning variables. Everything else is a fact and does not change.
- Every entity has a stable `@PlanningId`.
- Few and small choices: offer each entity only the values that can fit it. This saves more time than any setting.
- What was calculated before (overlaps, distances) is a field of a fact, not work inside a rule.

## The rules

- Constraint Streams. One rule, one method or class, named like the rule of the business. With many rules, one class each behind an interface: a new rule then changes no old one.
- **Hard** is what makes a plan impossible, **soft** what makes it worse. Never "a very large soft number".
- `forEachUniquePair` with `Joiners`; `filter` last, because it looks at every pair.
- Weights can be changed without a new version: `ConstraintWeightOverrides` in the solution. `@ConstraintConfiguration` is the old way.
- Parts that several rules use come from one shared method, so that they are calculated once.

```java
Constraint roomConflict(ConstraintFactory factory) {
  return factory.forEachUniquePair(Visit.class, Joiners.equal(Visit::slot), Joiners.equal(Visit::room))
      .penalize(HardSoftScore.ONE_HARD)
      .asConstraint("room-conflict");
}
```

## Traps we met

| What happened | Rule |
| --- | --- |
| Entities without a room were invisible, because `forEach` leaves out what is not completely placed | A rule about time starts from everything that has a time (`forEachIncludingUnassigned` and a filter) |
| A rule that joins a fact did nothing, and its test with "no penalty" was green, because the fact was missing | The solution always holds the fact, and each test gives it. Test also that the rule does punish |
| The first placement never ended with thousands of entities: all pairs of time and room were tried | Place one variable after the other, and try every change of the solver with data of real size |
| A stored plan could not be read any more, because a value had left the choices of its entity | Add the stored value to the choices when loading, and test with `SolutionManager` |
| A read just after the end still got the running solution | Ask for the stored state first |

## Tests

- `ConstraintVerifier` for each rule: it punishes, it does not punish, and the limit itself.
- One small run of the solver that must end with a possible plan. Ask for possible, not for an exact score. A test about how good a plan gets runs alone, because it depends on the speed of the computer.
- One run with `EnvironmentMode.FULL_ASSERT` finds rules that calculate wrongly after a change.

## In production

Stop when nothing got better for a while, and at the latest after a fixed time. Solving takes a whole processor: limit how many run at once. Send progress from the event of the best solution instead of asking again and again.
