import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DataUtils } from 'three';
import { FlexField } from '../../valley-01/interaction.js';

const foot = (x, z) => ({ x, z, vx:0, vz:0, radius:.3, grounded:true });
const step = 1 / 60;
function fold(field, x, z) {
  const i = Math.floor((x - field.x0) / field.c), j = Math.floor((z - field.z0) / field.c);
  return DataUtils.fromHalfFloat(field.data[(j * field.w + i) * 4 + 3]);
}

test('only feet on the ground part the grass, without advancing nearby springs twice', () => {
  const field = new FlexField(), alone = new FlexField(), walker = foot(.2, .2);
  const animals = [foot(3, .2), { ...foot(-3, .2), grounded:false }];
  for (let t = 0; t < 12; t++) {
    field.update(step, 0, 0, { epoch:0, walker, animals });
    alone.update(step, 0, 0, { epoch:0, walker, animals:[] });
  }
  assert.ok(fold(field, .2, .2) > .9);
  assert.ok(fold(field, 3, .2) > .9);
  assert.equal(fold(field, -3, .2), 0);
  const k = Math.floor((.2 - field.z0) / field.c) * field.w + Math.floor((.6 - field.x0) / field.c);
  assert.ok(field.dx[k] > .2);
  assert.equal(field.dx[k], alone.dx[k]);
  const jump = new FlexField();
  jump.update(step, 0, 0, { epoch:0, walker:{...walker, grounded:false}, animals:[] });
  assert.equal(jump.data.some(Boolean), false);
  jump.update(step, 0, 0); // older walks still use the eye
  assert.ok(jump.data.some(Boolean));
});

test('a moving animal leaves a slowly rising trail that resets with the walk', () => {
  const field = new FlexField(), runner = { ...foot(.2, .2), vx:5, radius:.58 };
  const contacts = { epoch:0, walker:null, animals:[runner] };
  for (let i = 0; i < 60; i++) {
    runner.x += runner.vx * step;
    field.update(step, 0, 0, contacts);
  }
  const trail = fold(field, 1, .2);
  assert.ok(trail > .45 && trail < fold(field, 4.2, .2));
  assert.equal(fold(field, 2, 2), 0);
  contacts.animals.length = 0;
  for (let i = 0; i < 120; i++) field.update(step, 0, 0, contacts);
  const rising = fold(field, 1, .2);
  assert.ok(rising > .1 && rising < trail * .5);
  for (let i = 0; i < 480; i++) field.update(step, 0, 0, contacts);
  assert.equal(fold(field, 1, .2), 0);
  contacts.animals.push(runner);
  field.update(step, 0, 0, contacts);
  assert.ok(field.data.some(Boolean));
  contacts.epoch++;
  field.update(0, 0, 0, contacts);
  assert.equal(field.data.some(Boolean), false);
});

test('a fast stride touches the grass between frames and does not smear across the field edge', () => {
  const field = new FlexField(), runner = { ...foot(1.4, .2), vx:24 };
  field.update(.1, 0, 0, { epoch:0, walker:null, animals:[runner, foot(15.8, .2)] });
  assert.ok(fold(field, .2, .2) > .8);
  assert.ok(fold(field, 15.4, .2) > .4);
  assert.equal(fold(field, 15.8, .2), 0);
});
