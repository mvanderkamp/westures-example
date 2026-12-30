'use strict';

const FRAME_DURATION = 1000 / 60;
const FRICTION = 0.95;
const BOUNCE = 0.85;
const SWIPE_MULTIPLIER = 7;
const MAX_VELOCITY = 7;
const MIN_VELOCITY = 0.1;
const MIN_SCALE = 0.5;
const MAX_SCALE = 1.8;
const HOVER_DELAY = 1500;
const SHADOW_HIDE_DELAY = 500;
const SHAPES = ['circle', 'square', 'oval', 'pill'];
const SHAPE_CLASSES = SHAPES.slice(1).map((shape) => `is-${shape}`);
const POINTER_CLASSES = ['square-pointer-left', 'square-pointer-right'];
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
    options: { minDelay: 300, maxDelay: 1000 },
  },
  twoSlow: {
    label: 'TWO SLOW TAPS',
    instruction: 'Tap twice slowly to change color',
    options: {
      minDelay: 300,
      maxDelay: 1000,
      maxRetain: 2000,
      numTaps: 2,
    },
  },
};
const COLORS = [
  '#f1c4a5',
  '#f4d36f',
  '#b8d98a',
  '#9dc7c6',
  '#9db9d8',
  '#c8b6d9',
  '#e6a6c1',
  '#ef9a9a',
  '#f0d9b5',
  '#e6b566',
  '#d8e58b',
  '#79bfa8',
  '#79b7c7',
  '#8299cf',
  '#a78dcc',
  '#d48ec1',
  '#dd8b72',
  '#e8c8a4',
  '#f3b7c8',
  '#d9b5a5',
  '#b8c8e8',
  '#a8d5c4',
  '#dec1ef',
  '#f2c0a3',
  '#c2d5a4',
  '#a7c7d8',
  '#d5b3c2',
  '#efc77f',
  '#b5d5e5',
  '#d2c0a8',
];

module.exports = {
  BOUNCE,
  COLORS,
  FRAME_DURATION,
  FRICTION,
  HOVER_DELAY,
  MAX_SCALE,
  MAX_VELOCITY,
  MIN_SCALE,
  MIN_VELOCITY,
  POINTER_CLASSES,
  SHADOW_HIDE_DELAY,
  SHAPE_CLASSES,
  SHAPES,
  SWIPE_MULTIPLIER,
  TAP_VARIANTS,
};
