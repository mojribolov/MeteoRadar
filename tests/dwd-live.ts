import assert from 'node:assert/strict';
import { colorize, discover, hour, imageUrl, swatches } from '../src/radar/map/dwd';

// EPSG:3857 crop covering Croatia. The live test uses WMS-advertised times
// and verifies the returned PNG itself, including on days with no local rain.
const area = { bbox: [1200000, 4800000, 2450000, 6300000], width: 400, height: 480 };

function validatePng(data: Buffer, forecast: boolean) {
  assert.ok(data.length > 32 && data.length <= 6_000_000);
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(data.toString('ascii', 12, 16), 'IHDR');
  assert.equal(data.readUInt32BE(16), area.width);
  assert.equal(data.readUInt32BE(20), area.height);

  let palette: Buffer | undefined;
  let alpha: Buffer | undefined;
  let pixels = 0;
  let end = false;
  for (let offset = 8; offset < data.length;) {
    const length = data.readUInt32BE(offset);
    const type = data.toString('ascii', offset + 4, offset + 8);
    assert.ok(!end && offset + 12 + length <= data.length);
    const chunk = data.subarray(offset + 8, offset + 8 + length);
    if (type === 'PLTE') palette = chunk;
    if (type === 'tRNS') alpha = chunk;
    if (type === 'IDAT') pixels += length;
    if (type === 'IEND') end = true;
    offset += length + 12;
  }
  assert.ok(pixels > 0 && end);
  if (!forecast) return;

  // DWD serves indexed LAWA PNGs. PLTE contains even the classes absent from
  // this crop, so a legend change is visible without a PNG decoder dependency.
  assert.equal(data[25], 3, 'ICON-EU PNG colour type changed');
  assert.ok(palette && palette.length % 3 === 0 && alpha && alpha.includes(0));
  const rendered = new Set<string>();
  for (let i = 0; i < palette.length / 3; i++) {
    if (alpha[i] === 0) continue;
    const rgba = new Uint8ClampedArray([...palette.subarray(i * 3, i * 3 + 3), 255]);
    colorize(rgba);
    rendered.add('#' + Buffer.from(rgba.subarray(0, 3)).toString('hex'));
  }
  assert.deepEqual(rendered, new Set(swatches));
}

async function check(kind: 'forecast' | 'satellite') {
  const signal = AbortSignal.timeout(60000);
  const frames = await discover(kind, signal);
  const forecast = kind === 'forecast';
  const frame = forecast ? frames[0] : frames[frames.length - 1];
  assert.ok(frame && frame.kind === kind);
  const step = (forecast ? 1 : 3) * hour;
  for (const [i, f] of frames.entries()) {
    assert.equal(f.at, frames[0].at + i * step);
    assert.equal(f.run, frame.run);
  }
  if (forecast) {
    assert.ok(frame.run && frame.at > frame.run && frames[frames.length - 1].at <= frame.run + 78 * hour);
  } else {
    assert.ok(frame.at <= Date.now() && frame.run === undefined);
  }
  const response = await fetch(imageUrl(frame, area), { signal, credentials: 'omit', redirect: 'error' });
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('content-type')?.startsWith('image/png'));
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  const data = Buffer.from(await response.arrayBuffer());
  validatePng(data, forecast);
  console.log(
    'DWD',
    kind,
    frames.length,
    'frames',
    new Date(frame.at).toISOString(),
    data.length,
    'PNG bytes',
  );
}

Promise.all([check('forecast'), check('satellite')]).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
