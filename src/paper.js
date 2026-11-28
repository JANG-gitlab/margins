import { createShader, NOISE } from './gl.js';

const FRAGMENT = `
precision highp float;
uniform vec2 res;
uniform float frame, mess, bass;
${NOISE}

void main() {
  vec2 p = gl_FragCoord.xy;
  float seed = floor(frame);
  float grain = noise(p * .9 + seed * 17.3);
  float dust = smoothstep(.985, 1., noise(p * .35 + seed * 3.1));
  float band = step(.982 - mess * .02, noise(vec2(floor(p.y / (res.y * .025)), seed * .7)));
  float streak = band * (.25 + .5 * noise(vec2(p.x * .02, seed))) * (.25 + mess + bass * .5);
  float v = grain * (.05 + mess * .08) + dust * .35 + streak * .35;
  gl_FragColor = vec4(vec3(v), 1.);
}
`;

export function createPaper(canvas) {
  const shader = createShader(canvas, FRAGMENT);
  const scale = 0.6;

  function resize() {
    shader.resize(Math.round(innerWidth * scale), Math.round(innerHeight * scale));
  }

  resize();
  addEventListener('resize', resize);

  return {
    draw(state) {
      shader.set('frame', state.frame);
      shader.set('mess', state.mess);
      shader.set('bass', state.bass);
      shader.draw();
    },
  };
}
