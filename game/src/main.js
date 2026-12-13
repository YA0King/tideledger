// Entry point: fixed-timestep loop, canvas scaling, screenshot staging.
import { Game } from './game.js';
import { render } from './render.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot } from './staging.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

const game = new Game(seed);
const sound = new Sound();
const input = new Input(canvas, game, sound);

if (shot) {
  stageShot(game, shot);
  render(ctx, game);
  // A second frame so fonts and gradients settle identically every run.
  requestAnimationFrame(() => render(ctx, game));
} else {
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      game.update(STEP, input.frame(), sound);
      accumulator -= STEP;
    }
    render(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
