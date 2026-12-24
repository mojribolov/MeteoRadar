// The launcher flips four local VectorDrawables. Frame zero is always the
// existing static drawable, also used in the picker and when motion is off.
const fs = require('node:fs/promises');
const path = require('node:path');

// Each entry follows the paint order of the source vector's <path> elements.
// Assign motion by component, not colour (ice, stars and mist share a palette).
const clouds = ['back', 'front'];
const night = ['moon', 'stars'];
const layers = {
  sun: ['disc', 'rays'], moon: night, cloud: clouds, cloud_light: ['front'],
  drizzle: [...clouds, 'rain'], rain: [...clouds, 'rain'], downpour: [...clouds, 'rain'],
  snow: [...clouds, 'snow'], sleet: [...clouds, 'rain', 'snow'],
  thunder: [...clouds, 'bolt'], storm: [...clouds, 'rain', 'bolt'],
  snow_storm: [...clouds, 'snow', 'bolt'],
  mist: [...clouds, 'mist'], mist_rain: [...clouds, 'mist', 'rain'],
  mist_snow: [...clouds, 'mist', 'snow'], wind: ['gust', 'breeze'],
};
for (const [name, cover] of Object.entries({
  mostly_clear: ['back'], partly: clouds, mostly_cloudy: clouds,
  showers: [...clouds, 'rain'], snow_showers: [...clouds, 'snow'], mist_clear: ['mist'],
})) {
  layers[name] = ['rays', 'disc', ...cover];
  layers[name + '_night'] = [...night, ...cover];
}

function group(body, attrs) {
  const values = Object.entries(attrs).map(([key, n]) => `android:${key}="${+n.toFixed(3)}"`);
  return `<group ${values.join(' ')}>${body}</group>`;
}

// All source icons share a 24×24 viewport. The paths moved independently here
// use absolute coordinates, with each raindrop, star or flake drawn separately.
function motion(layer, xml, frame) {
  const d = xml.match(/android:pathData="([^"]+)"/)[1];
  const swing = [0, 1, 0, -1][frame];
  const lift = [0, 0.5, 1, 0.5][frame];
  const runs = d.match(/M[^M]+/g);
  function pieces(count, animate) {
    if (runs.length % count) throw Error('Unexpected shape in ' + layer);
    let result = '';
    for (let i = 0; i < runs.length; i += count) {
      const part = runs.slice(i, i + count).join('');
      result += animate(xml.replace(d, part), part, i / count);
    }
    return result;
  }
  function middle(part) {
    const points = [...part.matchAll(/([\d.]+),([\d.]+)/g)];
    const centre = axis => {
      const values = points.map(p => +p[axis]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    };
    return { pivotX: centre(1), pivotY: centre(2) };
  }
  const opacity = (item, value) => item.replace('<path ', `<path android:fillAlpha="${value}" `);
  switch (layer) {
    case 'disc':
      return xml;
    case 'rays': {
      // The alternating long/short rays repeat after 45°, uniform rays after 30°.
      const period = runs.length === 16 ? 45 : 30;
      const scale = 1 - 0.04 * lift;
      return group(xml, { ...middle(d), rotation: period * frame / 4, scaleX: scale, scaleY: scale });
    }
    case 'moon':
    case 'stars':
      return pieces(1, (item, part, index) => {
        if (layer === 'moon' && index === 0) return item;
        const dim = layer === 'moon' ? lift : (index === 0 ? 1 - lift : (1 + swing) / 2);
        const scale = 1 - dim * 0.34;
        return group(opacity(item, 1 - dim * 0.5), { ...middle(part), scaleX: scale, scaleY: scale });
      });
    case 'back':
    case 'front': {
      // Travel inwards so the outer lobes stay in bounds even at the widest point.
      const direction = middle(d).pivotX > 12 ? -1 : 1;
      const depth = layer === 'back' ? 1 : -1;
      return group(xml, { translateX: direction * (depth === 1 ? 1.4 : 0.95) * lift, translateY: depth * 0.3 * swing });
    }
    case 'rain':
      return pieces(1, (item, part, index) => {
        // Stagger the wrap so at least one drop always remains clearly visible.
        const late = index % 2;
        const dy = (late ? [0, -1.05, -0.55, -0.2] : [0, 0.85, 1.55, -0.8])[frame];
        const dim = (late ? [1, 0.58, 0.8, 1] : [1, 0.95, 0.5, 0.75])[frame];
        return group(opacity(item, dim), { translateX: -dy * 0.23, translateY: dy, ...middle(part),
          scaleX: 0.5 + dim / 2, scaleY: 0.4 + dim * 0.6 });
      });
    case 'snow':
      // Six radial segments share one centre. A 60° rotation closes the loop.
      return pieces(6, (item, part, index) => {
        const direction = index % 2 ? -1 : 1;
        return group(item, { ...middle(part), rotation: direction * frame * 15,
          translateX: direction * swing * 0.38, translateY: direction * 0.48 * swing });
      });
    case 'bolt':
      return group(opacity(xml, 1 - lift * 0.32), { pivotX: 12, pivotY: 12, scaleY: 1 - lift * 0.16 });
    case 'mist':
      return pieces(1, (item, part, index) => group(item, { translateX: (index % 2 ? 0.85 : -0.85) * swing }));
    case 'gust':
      return pieces(1, (item, part, index) => group(item, { translateX: (index ? 1.2 : -1.2) * swing }));
    case 'breeze':
      return group(xml, { pivotX: 22, scaleX: 1 - 0.17 * lift });
    default:
      throw Error('Missing motion for ' + layer);
  }
}

async function generateIconFrames(res) {
  const dest = path.join(res, 'drawable');
  await fs.mkdir(dest, { recursive: true });
  for (const [name, plan] of Object.entries(layers)) {
    const base = await fs.readFile(path.join(__dirname, 'res/drawable', 'mr_' + name + '.xml'), 'utf8');
    for (let frame = 1; frame < 4; frame++) {
      let index = 0;
      const vector = base.replace(/<path\b[^>]*\/>/g, node => motion(plan[index++], node, frame));
      if (index !== plan.length) throw Error('Layer count changed in ' + name);
      await fs.writeFile(path.join(dest, `mr_${name}_f${frame}.xml`), vector);
    }
  }
}

module.exports = { generateIconFrames };
