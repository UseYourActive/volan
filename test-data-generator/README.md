# test-data-generator

Realistic test data for every service of volan: cars, and cars with one mistake; and still for the example customers, products and orders. It is a folder of its own because the tests of every service use it, with one idea of what a car or an order looks like.

## In a test

```java
TestData data = TestData.random();          // other data in every run; prints its seed
NewCar car = data.car();
for (BrokenCar broken : data.brokenCars()) { ... }
```

The same seed gives the same data everywhere. When a test fails, it is repeated with the printed number: `mvn verify -Dtestdata.seed=8123`.

The classes here are not those of a contract. A service turns a `NewCar` or a `NewOrder` into its own request, in one place of its tests.

## For other programs

```shell
mvn package
java -jar target/volan-test-data-0.1.0.jar cars 200 --members 20 --seed 7    # one JSON object per line
java -jar target/volan-test-data-0.1.0.jar orders 1000 --customers 50 --seed 7
java -jar target/volan-test-data-0.1.0.jar customers 20
java -jar target/volan-test-data-0.1.0.jar products
```

To fill the project on your computer: `node tools/local/cluster.mjs fill 200` in `volan`; the member with the most cars is called anna there.

## What makes it realistic

- One member in five has four of five cars, and one customer in five places four of five orders, so lists are long for some and empty for others.
- Every plate begins with `XX`, which no region has, for example `XX1234XX`. There is no VIN.
- One car in five has only a name; the others have a plate, make, model, year and fuel that fit together.
- Names of people and of cars have quotes, long words, other alphabets and signs that mean something in HTML or a spreadsheet.
- Nothing is "now", and nobody is real: addresses end in `example.com`.

## Work on it

```shell
mvn install     # builds and tests it, and services on this computer can use it
```

It is built after `commons`; `mvn install` in the root folder does both. Tests of services compare with the values here, so a changed one can break them: the pipeline tries all.

[Why a library and not a service](docs/decisions/0001-a-library-and-not-a-service.md)
