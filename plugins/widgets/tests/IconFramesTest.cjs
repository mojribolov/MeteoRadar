// Run directly with Node, no Android build required.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { XMLValidator } = require('fast-xml-parser');
const { generateIconFrames } = require('../iconFrames');

test('weather animation frames are complete and agree with Android resource references', async t => {
  const folder = await fs.mkdtemp(path.join(__dirname, '.frame-test-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  await generateIconFrames(folder);

  const root = path.join(__dirname, '..');
  const kotlin = await fs.readFile(path.join(root, 'src/AnimatedIcons.kt'), 'utf8');
  const generated = path.join(folder, 'drawable');
  const files = await fs.readdir(generated);
  const vectors = path.join(root, 'res/drawable');
  const names = (await fs.readdir(vectors)).filter(file =>
    !/^mr_(dark|light|no_radar|none|settings|refresh)\.xml$/.test(file)
  ).map(file => file.replace(/\.xml$/, ''));
  assert.equal(names.length, 28);
  assert.equal(files.length, names.length * 3);
  assert.ok(!files.some(name => name.startsWith('mr_none')));
  const paths = xml => [...xml.matchAll(/android:pathData="([^"]+)"/g)].map(m => m[1]).join('');

  for (const name of names) {
    const source = await fs.readFile(path.join(vectors, name + '.xml'), 'utf8');
    const frames = [source];
    const resources = ['base'];
    for (let i = 1; i < 4; i++) {
      const key = name + '_f' + i;
      const frame = await fs.readFile(path.join(generated, key + '.xml'), 'utf8');
      resources.push('R.drawable.' + key);
      assert.equal(XMLValidator.validate(frame), true, key);
      assert.doesNotMatch(frame, /NaN|undefined|Infinity/);
      assert.match(frame, /<group android:/);
      assert.equal(paths(frame), paths(source), key);
      frames.push(frame);
    }
    assert.equal(new Set(frames).size, 4, name);
    assert.ok(kotlin.includes(`R.drawable.${name} -> intArrayOf(${resources.join(', ')})`), name);
  }

  assert.ok(kotlin.includes('else -> intArrayOf(base, base, base, base)'));
  assert.match(await fs.readFile(path.join(generated, 'mr_sun_f2.xml'), 'utf8'), /rotation="22.5"/);
  assert.match(await fs.readFile(path.join(generated, 'mr_moon_f2.xml'), 'utf8'), /fillAlpha="0.5"/);
  assert.match(await fs.readFile(path.join(generated, 'mr_snow_f1.xml'), 'utf8'), /rotation="15"/);
  assert.match(await fs.readFile(path.join(generated, 'mr_rain_f1.xml'), 'utf8'), /translateY="0.85"/);
});
