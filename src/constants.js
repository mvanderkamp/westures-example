'use strict';

const FRAME_DURATION = 1000 / 60;
const FRICTION = 0.95;
const BOUNCE = 0.85;
const SWIPE_MULTIPLIER = 7;
const MAX_VELOCITY = 7;
const MIN_VELOCITY = 0.1;
const MIN_SCALE = 0.5;
const MAX_SCALE = 1.8;
const GUIDE_DELAY = 500;
const PRESS_DELAY = 1500;
const SHADOW_HIDE_DELAY = 500;
const SHAPES = ['circle', 'square', 'oval', 'pill'];
const SHAPE_CLASSES = SHAPES.slice(1).map((shape) => `is-${shape}`);
const TAP_VARIANTS = {
  single: {
    label: 'TAP',
    instruction: 'Tap to change color',
    options: {},
  },
  double: {
    label: 'DOUBLE TAP',
    instruction: 'Double tap to change color',
    options: { numTaps: 2 },
  },
  quickFive: {
    label: 'FIVE QUICK TAPS',
    instruction: 'Tap five times quickly to change color',
    options: { maxDelay: 1000, maxRetain: 1000, numTaps: 5 },
  },
  slow: {
    label: 'SLOW TAP',
    instruction: 'Tap slowly to change color',
    options: { minDelay: 250, maxDelay: 1000 },
  },
  twoSlow: {
    label: 'TWO SLOW TAPS',
    instruction: 'Tap twice slowly to change color',
    options: {
      minDelay: 250,
      maxDelay: 1000,
      maxRetain: 2000,
      numTaps: 2,
    },
  },
};
const COLORS = [
  '#ef9a9a',
  '#d98272',
  '#c77b63',
  '#f2c0a3',
  '#d2c0a8',
  '#f0d9b5',
  '#c99a52',
  '#e6b566',
  '#f4d36f',
  '#d8e58b',
  '#b8d98a',
  '#c2d5a4',
  '#9fb866',
  '#8ca965',
  '#70b58e',
  '#a8d5c4',
  '#79bfa8',
  '#62b7af',
  '#b5d5e5',
  '#75a9c7',
  '#9db9d8',
  '#7d8fc8',
  '#9a82bd',
  '#c8b6d9',
  '#dec1ef',
  '#be82a1',
  '#d48ec1',
  '#d5b3c2',
  '#f3b7c8',
  '#df8797',
];

module.exports = {
  BOUNCE,
  COLORS,
  FRAME_DURATION,
  FRICTION,
  GUIDE_DELAY,
  MAX_SCALE,
  MAX_VELOCITY,
  MIN_SCALE,
  MIN_VELOCITY,
  PRESS_DELAY,
  SHADOW_HIDE_DELAY,
  SHAPE_CLASSES,
  SHAPES,
  SWIPE_MULTIPLIER,
  TAP_VARIANTS,
};
