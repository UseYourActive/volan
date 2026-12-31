// Fills the service with orders of the generator, the way customers do: through its contract. The devtools use it for the
// whole project: node tools/local/cluster.mjs fill 1000
//   java -jar ../../test-data-generator/target/volan-test-data-0.1.0.jar orders 1000 > orders.jsonl
//   node localdeployment/local.mjs fill orders.jsonl

/** The one with the most orders is called anna, so that somebody who signs in as her sees a full page. */
function named(orders) {
  const count = Map.groupBy(orders, (o) => o.customer.id);
  const most = [...count].sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  return orders.map((o) => ({ ...o, user: o.customer.id === most ? 'anna' : o.customer.id }));
}

/**
 * @param {object[]} orders as the generator writes them
 * @param {{ baseUrl: string, token: (user: string) => string, atOnce?: number }} options
 */
export async function fill(orders, { baseUrl, token, atOnce = 8 }) {
  const waiting = named(orders);
  let placed = 0;
  const work = async () => {
    for (let o = waiting.shift(); o; o = waiting.shift()) {
      const response = await fetch(`${baseUrl}/orders/v1/orders`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token(o.user)}`, 'content-type': 'application/json', 'idempotency-key': o.key },
        body: JSON.stringify({ items: o.items }),
      });
      if (!response.ok) throw new Error(`An order was refused: ${response.status} ${await response.text()}`);
      await response.arrayBuffer();
      placed += 1;
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return `${placed} orders`;
}
