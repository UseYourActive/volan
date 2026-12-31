package com.volan.commons.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/** A rule nobody saw fail may check nothing. So every rule meets a good and a broken example. */
class ArchitectureRulesTest {

  @TestFactory
  Stream<DynamicTest> everyRuleAcceptsTheGoodExample() {
    return onExample("com.volan.good", false);
  }

  @TestFactory
  Stream<DynamicTest> everyRuleRefusesTheBrokenExample() {
    return onExample("com.volan.bad", true);
  }

  @Test
  void aWrongPackageNameIsNotTakenForAPass() {
    assertThatThrownBy(() -> ArchitectureRules.check("com.volan.nothing"))
        .hasMessageContaining("nothing was checked");
  }

  private static Stream<DynamicTest> onExample(final String root, final boolean broken) {
    final JavaClasses classes = new ClassFileImporter().importPackages(root);
    return ArchitectureRules.of(root).stream()
        .map(
            rule ->
                DynamicTest.dynamicTest(
                    rule.getDescription(),
                    () ->
                        assertThat(rule.allowEmptyShould(true).evaluate(classes).hasViolation())
                            .isEqualTo(broken)));
  }
}
