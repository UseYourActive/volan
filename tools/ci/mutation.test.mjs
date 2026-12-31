import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plan } from './mutation.mjs';

const SOURCES = {
  'app/src/main/java/com/shop/Order.java': 'class Order {}',
  'app/src/main/java/com/shop/package-info.java': 'package com.shop;',
  'app/src/test/java/com/shop/OrderTest.java': 'class OrderTest {}',
  'app/src/test/java/com/shop/OrderResourceTest.java': '@QuarkusTest class OrderResourceTest {}',
  'src/main/java/com/shop/Root.java': 'class Root {}',
};
const of = (changed) => plan({ changed, files: Object.keys(SOURCES), read: (f) => SOURCES[f] });

test('only changed classes that still exist, per module, with their inner classes', () => {
  const { modules } = of([...Object.keys(SOURCES), 'app/src/main/java/com/shop/Deleted.java', 'README.md', '']);
  assert.deepEqual([...modules], [['app', ['com.shop.Order', 'com.shop.Order$*']], ['.', ['com.shop.Root', 'com.shop.Root$*']]]);
  assert.equal(of(['README.md', 'app/src/test/java/com/shop/OrderTest.java']).modules.size, 0);
});

test('tests that start Quarkus are left out', () => {
  assert.deepEqual(of([]).slow, ['com.shop.OrderResourceTest']);
});
