// Draws the pictures of the profile with the GPU programs of the website, one frame after the other.
import { FORM, FORMS_VS } from 'site/lib/gfx/home-shaders';
import { FULL_VS, POINT_FS, TRAIL_FS, WALL_FS } from 'site/lib/gfx/stage-shaders';
import { buildAtlas, buildMask } from 'site/lib/gfx/glyphs';
import { link } from 'site/lib/gfx/stage';
import { pictures, LOOP, type Picture } from './pictures';

const TAU = Math.PI * 2;
const FPS = Number(new URLSearchParams(location.search).get('fps') ?? 12.5);
const ONLY = new URLSearchParams(location.search).get('only');
const fonts = { mono: 'GeistMono', display: 'Archivo' };

function swap(text: string, pairs: [string | RegExp, string][]) {
  for (const [from, to] of pairs) {
    const next = text.replaceAll(typeof from === 'string' ? from : from, to);
    if (next === text) throw new Error(`the website changed, not found: ${from}`);
    text = next;
  }
  return text;
}

// Everything that moves has to be back where it began after LOOP seconds.
const turns = (k: string) => ((TAU / LOOP) * Math.max(1, Math.round((Number(k) * LOOP) / TAU))).toFixed(6);
const forms = swap(FORMS_VS, [
  ['+ 0.17 * uT +', `+ 0.5 * sin(uT * 0.6) +`],
  ['pulse(-t, 0.11,', 'pulse(-t, 0.1,'],
  ['fract(uT * 0.42 -', `fract(uT * ${(4 / LOOP).toFixed(6)} * one -`],
  // a land that repeats
  ['sin(x * 2.3 + z * 1.2) + 0.33 * sin(x * 4.7 - z * 0.9 + 1.3) + 0.16 * sin(x * 9.1 + z * 2.3)', 'sin(x * 2.3 + z * 1.2) + 0.33 * sin(x * 4.7 - z * 1.2 + 1.3) + 0.16 * sin(x * 9.1 + z * 2.4)'],
  ['abs(x + 0.25 * sin(z * 0.6))', 'abs(x + 0.25 * sin(z * 1.2))'],
  ['z - uT * 0.3 - p * 3.2', `z - uT * ${(TAU / 1.2 / LOOP).toFixed(6)} * one - p * 3.2`],
  ['vec2(x * 3.2, far * 2.2) * clamp(uAt.z / 60.0, 0.6, 1.0)', `vec2(x * 1.92, far * ${((8 * 1.2) / TAU).toFixed(6)})`],
  ['#define TAU', '#define one 1.0\n#define TAU'],
  [' * (0.9 + 0.1 * grain) * uAlpha', ' * 0.95 * uAlpha'], // even shades: smaller files
])
  .replace(/uT \* (\d\.\d+)(?!\d| \* one)/g, (_, k) => `uT * ${turns(k)}`);
const wallText = swap(WALL_FS, [
  ['float v = here.r;', 'float v = floor(here.r * 9.0 + 0.5) / 9.0;'],
  ['float glow = textureLod(uTrail, uv, 3.0).r * 0.5 + textureLod(uTrail, uv, 4.6).r * 0.7;', 'float glow = 0.0;'],
  ['col *= 1.0 - 0.35 * dot(vu, vu);', ''],
  ['col += vec3(0.92, 0.95, 1.0) * glow * 0.055;', ''],
  ['mix(0.18, 6.0, step(0.9, hC))', 'mix(0.2, 6.0, step(0.9, hC))'],
  ['float tick = floor(uClock * rate + hA * 31.0);', `float tick = mod(floor(uClock * rate + hA * 31.0), floor(rate * ${LOOP.toFixed(1)} + 0.5));`],
  ['(0.68 + 0.26 * hash2(ci + vec2(tick, 1.0)))', '(0.7 + 0.06 * floor(5.0 * hash2(ci + vec2(tick, 1.0))))'],
]);

async function draw(pic: Picture) {
  const { width, height, pitch, dpr, glyph } = pic;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true })!;
  gl.bindVertexArray(gl.createVertexArray());
  const points = link(gl, forms, POINT_FS);
  const trail = link(gl, FULL_VS, TRAIL_FS);
  const wall = link(gl, FULL_VS, wallText);
  const dots = [Math.ceil(width / pitch), Math.ceil(height / pitch)];

  const texture = (min: number, image?: TexImageSource) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, min === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, dots[0], dots[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const into = (t: WebGLTexture) => {
    const b = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return b;
  };
  const now = texture(gl.NEAREST);
  const target = into(now);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, dots[0], dots[1]);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  const trails = [0, 1].map(() => texture(gl.LINEAR_MIPMAP_LINEAR));
  const trailTargets = trails.map(into);
  const letters = buildAtlas(glyph[0], glyph[1], dpr, fonts);
  const atlas = texture(gl.LINEAR, letters.canvas);
  const box = pic.word ?? { text: ' ', x: 0, y: -9999, w: 64, h: 32 };
  const mask = texture(gl.LINEAR, buildMask(box.w * 2, box.h * 2, fonts, box.text));
  const bind = (unit: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const x = out.getContext('2d')!;
  const frames = Math.round(FPS * LOOP);
  let flip = 0;
  for (let i = -12; i < frames; i++) { // a few before the first, for the afterglow
    const T = (((i + frames) / frames) * LOOP + pic.from) % LOOP;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, dots[0], dots[1]);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0.5, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(points.p);
    for (const s of pic.shots(T)) {
      const along = s.along ?? 660, around = s.around ?? 190;
      gl.uniform2i(points.at('uN'), along, around);
      gl.uniform2f(points.at('uRes'), dots[0], dots[1]);
      gl.uniform3f(points.at('uAt'), s.x / pitch, s.y / pitch, s.r / pitch);
      gl.uniform3f(points.at('uPose'), s.tilt ?? 0, s.swing ?? 0, s.spin ?? 0);
      gl.uniform1f(points.at('uWide'), (width / 2 / s.r) * 1.14);
      gl.uniform2i(points.at('uForm'), FORM[s.form], FORM[s.form]);
      gl.uniform1f(points.at('uMix'), 0);
      gl.uniform2f(points.at('uPlay'), s.play ?? 1, 0);
      gl.uniform1f(points.at('uT'), T);
      gl.uniform1f(points.at('uRoll'), s.roll ?? 0);
      gl.uniform1f(points.at('uDust'), 0);
      gl.uniform1f(points.at('uAlpha'), 1);
      gl.uniform1f(points.at('uHollow'), s.hollow ?? 1);
      gl.uniform3f(points.at('uMouse'), -9999, -9999, 0);
      gl.drawArrays(gl.POINTS, 0, along * around * 2);
    }
    gl.disable(gl.DEPTH_TEST);

    const last = flip;
    flip = 1 - flip;
    gl.bindFramebuffer(gl.FRAMEBUFFER, trailTargets[flip]);
    gl.useProgram(trail.p);
    bind(0, now);
    bind(1, trails[last]);
    gl.uniform1i(trail.at('uNow'), 0);
    gl.uniform1i(trail.at('uBefore'), 1);
    gl.uniform1f(trail.at('uKeep'), Math.pow(0.8, 60 / FPS));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    bind(1, trails[flip]);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (i < 0) continue;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(wall.p);
    bind(0, now);
    bind(2, mask);
    bind(3, atlas);
    for (const [k, name] of ['uNow', 'uTrail', 'uMask', 'uAtlas'].entries()) gl.uniform1i(wall.at(name), k);
    gl.uniform2f(wall.at('uSize'), width, height);
    gl.uniform1f(wall.at('uDpr'), dpr);
    gl.uniform1f(wall.at('uPitch'), pitch);
    gl.uniform2i(wall.at('uDots'), dots[0], dots[1]);
    gl.uniform4f(wall.at('uWord'), box.x, box.y, box.w, box.h);
    gl.uniform3f(wall.at('uWordIn'), pic.word ? 1 : 0, 1.3, 1);
    gl.uniform4f(wall.at('uGlyph'), glyph[0], glyph[1], letters.count, letters.dense);
    gl.uniform3f(wall.at('uMouse'), -9999, -9999, 0);
    gl.uniform1f(wall.at('uClock'), T);
    gl.uniform1f(wall.at('uMove'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    x.globalCompositeOperation = 'copy';
    x.drawImage(canvas, 0, 0);
    x.save();
    x.globalCompositeOperation = 'source-over';
    x.scale(dpr, dpr);
    pic.write?.(x);
    const image = x.getImageData(0, 0, out.width, out.height);
    const d = image.data;
    for (let k = 0; k < d.length; k += 4) { // 14 shades, closer together in the dark: 16 colours make small files
      const v = Math.max(0, Math.min(1, (d[k + 1] - 8.4) / 229));
      d[k] = d[k + 1] = d[k + 2] = 9 + 227 * (Math.round(v ** 0.6 * 13) / 13) ** (1 / 0.6);
    }
    x.putImageData(image, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.beginPath();
    x.roundRect(0, 0, width, height, 14);
    x.fill();
    x.restore();
    const png = await new Promise<Blob>((r) => out.toBlob((b) => r(b!), 'image/png'));
    await fetch(`/frame/${pic.name}/${String(i).padStart(4, '0')}`, { method: 'POST', body: png });
  }
}

(async () => {
  for (const f of ['800 40px Archivo', '500 20px GeistMono', '400 20px GeistPixel']) await document.fonts.load(f);
  for (const pic of pictures) if (!ONLY || ONLY.split(',').includes(pic.name)) await draw(pic);
  await fetch('/done', { method: 'POST', body: 'ok' });
})().catch((e) => fetch('/done', { method: 'POST', body: String(e?.stack ?? e) }));
