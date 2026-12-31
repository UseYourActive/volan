// Fills the service with made-up cars of the generator, the way members add them: through its contract. The devtools use it
// for the whole project: node tools/local/cluster.mjs fill 200
//   java -jar ../../test-data-generator/target/volan-test-data-0.1.0.jar cars 200 > cars.jsonl
//   node localdeployment/local.mjs fill cars.jsonl

/** The one with the most cars is called anna, so that somebody who signs in as her sees more than one page. */
function named(cars) {
  const count = Map.groupBy(cars, (c) => c.owner);
  const most = [...count].sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  return cars.map((c) => ({ ...c, owner: c.owner === most ? 'anna' : c.owner }));
}

/**
 * @param {object[]} cars as the generator writes them
 * @param {{ baseUrl: string, token: (user: string) => string, atOnce?: number }} options
 */
export async function fill(cars, { baseUrl, token, atOnce = 8 }) {
  const waiting = named(cars);
  let added = 0;
  const work = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { key, owner, ...details } = next;
      const response = await fetch(`${baseUrl}/garage/v1/cars`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token(owner)}`, 'content-type': 'application/json', 'idempotency-key': key },
        // What the owner does not say is left out, as the client does it
        body: JSON.stringify(details, (_, value) => value ?? undefined),
      });
      if (!response.ok) throw new Error(`A car was refused: ${response.status} ${await response.text()}`);
      await response.arrayBuffer();
      added += 1;
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return `${added} cars`;
}
