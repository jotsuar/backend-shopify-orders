/**
 * Simulates 100 concurrent Shopify orders hitting the webhook endpoint.
 * Usage: ts-node -r tsconfig-paths/register src/infrastructure/scripts/simulate-bulk-orders.ts
 *
 * Requires the backend to be running on BACKEND_URL (default: http://localhost:3000).
 */
import * as https from 'https';
import * as http from 'http';

const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:3000';
const TOTAL_ORDERS = 100;
const CONCURRENCY = 20;

interface LineItem {
  product_id: string;
  quantity: number;
  properties?: { name: string; value: string }[];
}

function buildPayload(i: number): object {
  const itemCount = (i % 7) + 1;
  const hasFragile = i % 5 === 0;

  const lineItems: LineItem[] = Array.from({ length: itemCount }, (_, j) => {
    const item: LineItem = { product_id: `prod-${i}-${j}`, quantity: 1 };
    if (hasFragile && j === 0) {
      item.properties = [{ name: 'fragile', value: 'true' }];
    }
    return item;
  });

  return {
    id: `bulk-sim-order-${String(i).padStart(4, '0')}`,
    line_items: lineItems,
  };
}

async function postOrder(payload: object): Promise<{ status: number; queued: boolean }> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const url = new URL('/api/webhooks/shopify', BACKEND_URL);
    const lib = url.protocol === 'https:' ? https : http;

    const req = lib.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data) as { queued: boolean };
            resolve({ status: res.statusCode ?? 0, queued: json.queued });
          } catch {
            resolve({ status: res.statusCode ?? 0, queued: false });
          }
        });
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function runBatch(indices: number[]): Promise<void> {
  await Promise.all(
    indices.map(async (i) => {
      try {
        const result = await postOrder(buildPayload(i));
        const orderId = `bulk-sim-order-${String(i).padStart(4, '0')}`;
        console.log(`[${orderId}] HTTP ${result.status} queued=${result.queued}`);
      } catch (err) {
        console.error(`[order-${i}] ERROR:`, (err as Error).message);
      }
    }),
  );
}

async function main() {
  console.log(`Simulating ${TOTAL_ORDERS} orders against ${BACKEND_URL} (concurrency: ${CONCURRENCY})`);
  console.log('─'.repeat(60));

  const start = Date.now();

  for (let offset = 0; offset < TOTAL_ORDERS; offset += CONCURRENCY) {
    const batch = Array.from(
      { length: Math.min(CONCURRENCY, TOTAL_ORDERS - offset) },
      (_, j) => offset + j + 1,
    );
    await runBatch(batch);
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log('─'.repeat(60));
  console.log(`Done. ${TOTAL_ORDERS} orders sent in ${elapsed}s`);
}

main().catch((err) => {
  console.error('Simulation failed:', err);
  process.exit(1);
});
