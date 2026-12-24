import assert from 'node:assert/strict';
import { observations, RadarCache, pixels } from '../src/radar/map/opera';
import { viewport } from '../src/radar/map/projection';

async function main() {
  const signal = AbortSignal.timeout(45000);
  const frames = await observations(signal);
  const latest = frames[frames.length - 1];
  const world = 256 * 2 ** 8;
  const visible = viewport(
    world * (16.034 / 360 + 0.5) - 196,
    (world * (1 - Math.asinh(Math.tan((45.822 * Math.PI) / 180)) / Math.PI)) / 2 - 335,
    8,
    393,
    670,
  ).visible;
  const store = new RadarCache();
  const blocks = await store.load(latest, visible, signal);
  assert.ok(blocks.size === visible.size && blocks.size > 0);
  for (const values of blocks.values())
    assert.ok(values.length === pixels && values.some((x) => x !== 255));
  console.log(
    'EUMETNET OPERA',
    frames.length,
    'frames',
    new Date(latest.at).toISOString(),
    latest.size,
    'bytes, decoded',
    blocks.size,
    'visible blocks',
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
