# test-data-generator

Realistic test data for every service of volan: customers, products, orders, and orders with one mistake. It is a folder of its own because the tests of every service use it, with one idea of what a customer or an order looks like.

## In a test

```java
TestData data = TestData.random();          // other data in every run; prints its seed
NewOrder order = data.order();
for (BrokenOrder broken : data.brokenOrders()) { ... }
```

The same seed gives the same data everywhere. When a test fails, it is repeated with the printed number: `mvn verify -Dtestdata.seed=8123`.

The classes here are not those of a contract. A service turns a `NewOrder` into its own request, in one place of its `test-base`.

## For other programs

```shell
mvn package
java -jar target/volan-test-data-0.1.0.jar orders 1000 --customers 50 --seed 7    # one JSON object per line
java -jar target/volan-test-data-0.1.0.jar customers 20
java -jar target/volan-test-data-0.1.0.jar products
```

To fill the project on your computer: `node tools/local/cluster.mjs fill 1000` in `volan`.

## What makes it realistic

- One customer in five places four of five orders, so lists are long for some and empty for others.
- Names have quotes, long words, other alphabets and signs that mean something in HTML or a spreadsheet.
- Nothing is "now", and nobody is real: addresses end in `example.com`.

## Work on it

```shell
mvn install     # builds and tests it, and services on this computer can use it
```

It is built after `commons`; `mvn install` in the root folder does both. Tests of services compare with the values here, so a changed one can break them: the pipeline tries all.

[Why a library and not a service](docs/decisions/0001-a-library-and-not-a-service.md)
