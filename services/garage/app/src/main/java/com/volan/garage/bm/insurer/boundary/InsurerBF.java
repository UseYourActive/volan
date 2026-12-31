package com.volan.garage.bm.insurer.boundary;

import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;

/**
 * Names of insurers that help with typing. A paper can have any other name, so nothing compares
 * with them. Where they come from is in docs/paper-rules.md.
 */
@ApplicationScoped
public class InsurerBF {

  /** In the order of the alphabet, capitals or not. */
  private static final List<String> NAMES =
      List.of(
          "Алианц България",
          "Армеец",
          "Бул Инс",
          "Булстрад",
          "Групама",
          "Дженерали",
          "ДЗИ",
          "Евроинс",
          "Лев Инс",
          "ОЗК");

  public List<String> list() {
    return NAMES;
  }
}
