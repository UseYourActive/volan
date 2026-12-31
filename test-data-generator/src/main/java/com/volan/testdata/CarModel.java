package com.volan.testdata;

import java.util.List;

/** What is built and sold, so that make, model, year and fuel of a car fit together. */
record CarModel(String make, String model, int firstYear, List<String> fuels) {

  static final List<CarModel> ALL =
      List.of(
          new CarModel("Toyota", "Corolla", 1966, List.of("PETROL", "DIESEL")),
          new CarModel("Volkswagen", "Golf", 1974, List.of("PETROL", "DIESEL", "CNG")),
          new CarModel("Škoda", "Octavia", 1996, List.of("PETROL", "DIESEL", "CNG")),
          new CarModel("Citroën", "C3", 2002, List.of("PETROL", "DIESEL")),
          new CarModel("Dacia", "Sandero", 2008, List.of("PETROL", "LPG")),
          new CarModel("Лада", "Нива", 1977, List.of("PETROL", "LPG")),
          new CarModel("Mercedes-Benz", "C 220 d T-Modell 4MATIC", 2014, List.of("DIESEL")),
          new CarModel("Tesla", "Model 3", 2017, List.of("ELECTRIC")));
}
