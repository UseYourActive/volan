package com.volan.testdata;

import java.util.List;

/** Names of invented people and of their cars. Each kind of name has broken a program somewhere. */
final class Names {

  static final List<String> ALL =
      List.of(
          "Anna Schmidt",
          "Sean O'Neill",
          "Мария Димитрова",
          "José Ángel Núñez-García",
          "Zoë van der Berg",
          "Nguyễn Thị Minh",
          "李小龙",
          "عمر حسن",
          "Li",
          "Null Miller",
          "Wolfeschlegelsteinhausenbergerdorff Hubert Blaine",
          "Eve <b>Bold</b>",
          "=SUM(A1:A9) Smith",
          "Kim \"Kit\" Larsen, Jr.");

  /** What people call their cars; the longest has the 60 characters that are allowed. */
  static final List<String> CARS =
      List.of(
          "Family car",
          "Grandma's car",
          "Колата на баба",
          "Zoë's Käfer",
          "家用车",
          "سيارة العائلة",
          "🚗 Weekend",
          "X",
          "null",
          "'; DROP TABLE t_car; --",
          "The old one we share with the neighbours, but only on Sunday",
          "The <b>big</b> van",
          "=SUM(A1:A9)",
          "The \"fast\" one, red");

  private Names() {}
}
