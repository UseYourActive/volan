package com.volan.commons.test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * Where code may go and who may know whom.
 *
 * <pre>
 * api.name.vN         ways in: REST and queues
 * bm.feature          the rules: boundary (BF), control (BA), entity (BE, DO)
 * integration.system  ways out: boundary (ESI), control, entity (DO), exceptions
 * web                 technical things around every request
 * generated           made from the contracts and the tables, never by hand
 * </pre>
 */
public final class ArchitectureRules {

  private static final String BOUNDARY = "boundary";
  private static final String CONTROL = "control";
  private static final String ENTITY = "entity";

  private final String root;

  private ArchitectureRules(final String root) {
    this.root = root;
  }

  public static List<ArchRule> of(final String root) {
    return new ArchitectureRules(root).all();
  }

  /** The one call for the test of a service. */
  public static void check(final String root) {
    final var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(root);
    if (classes.isEmpty()) {
      throw new AssertionError("No class found below " + root + ", so nothing was checked");
    }
    of(root).forEach(rule -> rule.allowEmptyShould(true).check(classes));
  }

  private List<ArchRule> all() {
    return List.of(
        layerDoesNotKnow("api", "integration", "web"),
        layerDoesNotKnow("bm", "api", "web"),
        layerDoesNotKnow("integration", "api", "bm", "web"),
        forbid(
            "api calls the boundary of a feature, never its control",
            d -> in(d.getOriginClass(), "api") && partOf(d.getTargetClass(), "bm", CONTROL)),
        forbid(
            "control does not call the boundary of its own feature",
            d ->
                partOf(d.getOriginClass(), "bm", CONTROL)
                    && partOf(d.getTargetClass(), "bm", BOUNDARY)
                    && sameFeature(d)),
        forbid(
            "a feature uses another one only through its boundary and its data",
            d ->
                in(d.getOriginClass(), "bm")
                    && partOf(d.getTargetClass(), "bm", CONTROL)
                    && !sameFeature(d)),
        slices()
            .matching(root + ".bm.(*)..")
            .should()
            .beFreeOfCycles()
            .as("features have no cycles"),
        noClasses()
            .that()
            .resideInAPackage(root + "..entity..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage(root + "..boundary..", root + "..control..")
            .as("entity knows nobody"),
        noClasses()
            .that()
            .resideInAPackage(root + ".bm..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("..generated.contract..")
            .as("generated contract classes stop at api and integration"),
        forbid(
            "only the control of a feature touches tables",
            d ->
                isTable(d.getTargetClass())
                    && isOurs(d.getOriginClass())
                    && !partOf(d.getOriginClass(), "bm", CONTROL)),
        classes().should(new TableHasOneOwner()).as("a table belongs to one feature"),
        classes()
            .that()
            .haveSimpleNameEndingWith("Resource")
            .and()
            .areTopLevelClasses()
            .should()
            .beAnnotatedWith("jakarta.ws.rs.Path")
            .as("a Resource repeats @Path, or its own annotations like @Audited are not seen"),
        lives("Resource", "..api..boundary.."),
        lives("Subscriber", "..api..boundary.."),
        lives("BF", "..bm..boundary.."),
        lives("BA", "..control.."),
        lives("BE", "..bm..entity.."),
        lives("DO", "..entity.."),
        lives("ESI", "..integration..boundary.."),
        isCalled("..bm..boundary..", "BF"),
        isCalled("..bm..control..", "BA", "Config", "Mapper"),
        isCalled("..bm..entity..", "BE", "DO", "Mapper"),
        isCalled("..integration..boundary..", "ESI"),
        noFields()
            .should()
            .beAnnotatedWith("jakarta.inject.Inject")
            .as("injection goes through the constructor"),
        forbidCall(
            "code asks the injected Clock for the time",
            List.of(
                Instant.class,
                LocalDate.class,
                LocalDateTime.class,
                OffsetDateTime.class,
                ZonedDateTime.class),
            "now"));
  }

  private ArchRule layerDoesNotKnow(final String layer, final String... others) {
    final String[] packages = new String[others.length];
    for (int i = 0; i < others.length; i++) {
      packages[i] = root + "." + others[i] + "..";
    }
    return noClasses()
        .that()
        .resideInAPackage(root + "." + layer + "..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(packages)
        .as(layer + " does not know " + String.join(" and ", others));
  }

  private static ArchRule lives(final String suffix, final String place) {
    return classes()
        .that()
        .haveSimpleNameEndingWith(suffix)
        .and()
        .areTopLevelClasses()
        .and()
        .resideOutsideOfPackage("..generated..")
        .should()
        .resideInAPackage(place)
        .as("a " + suffix + " lives in " + place);
  }

  /** The name tells the role, so nobody has to open a class to know it. Enums name themselves. */
  private ArchRule isCalled(final String place, final String... endings) {
    return classes()
        .that()
        .resideInAPackage(place)
        .and()
        .areTopLevelClasses()
        .and()
        .areNotEnums()
        .should(
            new ArchCondition<JavaClass>("end with " + String.join(" or ", endings)) {
              @Override
              public void check(final JavaClass c, final ConditionEvents events) {
                if (isOurs(c) && Arrays.stream(endings).noneMatch(c.getSimpleName()::endsWith)) {
                  events.add(SimpleConditionEvent.violated(c, c.getName() + " has no role"));
                }
              }
            })
        .as("a class in " + place + " ends with " + String.join(" or ", endings));
  }

  private static ArchRule forbid(final String description, final Predicate<Dependency> bad) {
    return classes()
        .should(
            new ArchCondition<JavaClass>(description) {
              @Override
              public void check(final JavaClass origin, final ConditionEvents events) {
                origin.getDirectDependenciesFromSelf().stream()
                    .filter(bad)
                    .forEach(d -> events.add(SimpleConditionEvent.violated(d, d.getDescription())));
              }
            })
        .as(description);
  }

  /** Only the call without a clock is meant: now(clock) is fine. */
  private static ArchRule forbidCall(
      final String description, final List<Class<?>> owners, final String method) {
    return classes()
        .should(
            new ArchCondition<JavaClass>(description) {
              @Override
              public void check(final JavaClass origin, final ConditionEvents events) {
                origin.getMethodCallsFromSelf().stream()
                    .filter(c -> owners.stream().anyMatch(c.getTargetOwner()::isEquivalentTo))
                    .filter(c -> c.getName().equals(method))
                    .filter(c -> c.getTarget().getRawParameterTypes().isEmpty())
                    .forEach(c -> events.add(SimpleConditionEvent.violated(c, c.getDescription())));
              }
            })
        .as(description);
  }

  private boolean isOurs(final JavaClass c) {
    return in(c, "api") || in(c, "bm") || in(c, "integration") || in(c, "web");
  }

  private boolean in(final JavaClass c, final String layer) {
    return (c.getPackageName() + ".").startsWith(root + "." + layer + ".");
  }

  private boolean partOf(final JavaClass c, final String layer, final String part) {
    return in(c, layer) && (c.getPackageName() + ".").contains("." + part + ".");
  }

  private boolean sameFeature(final Dependency d) {
    return feature(d.getOriginClass()).equals(feature(d.getTargetClass()));
  }

  /** The package right below bm. */
  private String feature(final JavaClass c) {
    return c.getPackageName().substring((root + ".bm.").length()).split("\\.")[0];
  }

  private static boolean isTable(final JavaClass c) {
    return !c.isInterface() && c.isAssignableTo("org.jooq.Table");
  }

  private final class TableHasOneOwner extends ArchCondition<JavaClass> {

    private final Map<String, String> owners = new HashMap<>();

    TableHasOneOwner() {
      super("use only tables of their own feature");
    }

    @Override
    public void check(final JavaClass origin, final ConditionEvents events) {
      if (!in(origin, "bm")) {
        return;
      }
      final String feature = feature(origin);
      origin.getDirectDependenciesFromSelf().stream()
          .filter(d -> isTable(d.getTargetClass()))
          .forEach(
              d -> {
                final String owner =
                    owners.computeIfAbsent(d.getTargetClass().getName(), _ -> feature);
                if (!owner.equals(feature)) {
                  events.add(
                      SimpleConditionEvent.violated(
                          d, d.getDescription() + ", but the table belongs to " + owner));
                }
              });
    }
  }
}
