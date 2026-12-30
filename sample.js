'use strict';

const westures = require('westures');
const region = new westures.Region();
const arena = document.querySelector('#arena');
const readout = document.querySelector('#gesture-readout');
const objects = document.querySelectorAll('.object');
const playthings = [];
const announcedGestures = new Set();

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

function reduce(value, frameScale = 1) {
  value *= Math.pow(FRICTION, frameScale);
  return Math.abs(value) < MIN_VELOCITY ? 0 : value;
}

function announce(gesture) {
  announcedGestures.add(gesture);
  readout.innerText = [...announcedGestures].join(' + ');
}

// Defines local geometry; the shape applies scale and rotation.
function createCollisionShape(getLocalPoints) {
  return {
    getPolygon(center, width, height, rotation) {
      const points = getLocalPoints(width / 2, height / 2);
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);

      return points.map((point) => ({
        x: center.x + point.x * cos - point.y * sin,
        y: center.y + point.x * sin + point.y * cos,
      }));
    },
  };
}

function getEllipsePoints(halfWidth, halfHeight) {
  return Array.from({ length: 16 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 16;
    return {
      x: Math.cos(angle) * halfWidth,
      y: Math.sin(angle) * halfHeight,
    };
  });
}

const COLLISION_SHAPES = {
  circle: createCollisionShape((halfWidth, halfHeight) => {
    const halfSize = Math.min(halfWidth, halfHeight);
    return getEllipsePoints(halfSize, halfSize);
  }),
  square: createCollisionShape((halfWidth, halfHeight) => [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ]),
  oval: createCollisionShape((halfWidth, halfHeight) => {
    return getEllipsePoints(halfWidth, halfHeight);
  }),
  pill: createCollisionShape((halfWidth, halfHeight) => {
    const endRadius = halfHeight;
    const straightHalf = halfWidth - endRadius;
    const points = [];

    for (let index = 0; index < 8; index++) {
      const angle = -Math.PI / 2 + (Math.PI * index) / 7;
      points.push({
        x: straightHalf + Math.cos(angle) * endRadius,
        y: Math.sin(angle) * endRadius,
      });
    }
    for (let index = 0; index < 8; index++) {
      const angle = Math.PI / 2 + (Math.PI * index) / 7;
      points.push({
        x: -straightHalf + Math.cos(angle) * endRadius,
        y: Math.sin(angle) * endRadius,
      });
    }

    return points;
  }),
};

function createAnimationScheduler(resolveCollisions) {
  const active = new Set();
  let frameId = null;
  let previousTimestamp = null;
  let frameInProgress = false;

  function frame(timestamp) {
    frameId = null;
    frameInProgress = true;
    const frameScale = previousTimestamp === null
      ? 1
      : Math.min((timestamp - previousTimestamp) / FRAME_DURATION, 3);
    const stepCount = Math.max(1, Math.ceil(frameScale));
    const stepScale = frameScale / stepCount;
    previousTimestamp = timestamp;

    for (let step = 0; step < stepCount; step++) {
      active.forEach((plaything) => plaything.step(stepScale));
      if ([...active].some((plaything) => plaything.needsPhysics())) {
        resolveCollisions();
      }
      active.forEach((plaything) => plaything.stopIfIdle());
      active.forEach((plaything) => plaything.clearGeometryChanged());
    }
    active.forEach((plaything) => plaything.render());
    frameInProgress = false;

    if (active.size > 0) {
      frameId = window.requestAnimationFrame(frame);
    } else {
      previousTimestamp = null;
    }
  }

  function add(plaything) {
    active.add(plaything);
    if (frameId === null && !frameInProgress) {
      frameId = window.requestAnimationFrame(frame);
    }
  }

  function remove(plaything) {
    active.delete(plaything);
  }

  return { add, remove };
}

function getAxes(polygon) {
  return polygon.map((point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    const edgeX = next.x - point.x;
    const edgeY = next.y - point.y;
    const length = Math.hypot(edgeX, edgeY);
    return { x: -edgeY / length, y: edgeX / length };
  });
}

function project(polygon, axis) {
  const values = polygon.map((point) => point.x * axis.x + point.y * axis.y);
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

// The Separating Axis Theorem returns the minimum collision direction and
// penetration depth.
// Reference: https://dyn4j.org/2010/01/sat/
function getCollision(polygonA, polygonB, centerA, centerB) {
  const axes = [...getAxes(polygonA), ...getAxes(polygonB)];
  let smallestOverlap = Infinity;
  let collisionAxis = null;

  for (const axis of axes) {
    const projectionA = project(polygonA, axis);
    const projectionB = project(polygonB, axis);
    const overlap = Math.min(projectionA.max, projectionB.max) -
      Math.max(projectionA.min, projectionB.min);
    if (overlap <= 0) {
      return null;
    }
    if (overlap < smallestOverlap) {
      smallestOverlap = overlap;
      collisionAxis = axis;
    }
  }

  const directionX = centerA.x - centerB.x;
  const directionY = centerA.y - centerB.y;
  if (directionX * collisionAxis.x + directionY * collisionAxis.y < 0) {
    collisionAxis = {
      x: -collisionAxis.x,
      y: -collisionAxis.y,
    };
  }

  return {
    normal: collisionAxis,
    depth: smallestOverlap,
  };
}

// Bridges live element geometry to detection; physics response stays in
// Plaything.
function createHitbox({
  getShape,
  getBounds,
  getSize,
  getRotation,
}) {
  function getCenter() {
    const bounds = getBounds();
    return {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    };
  }

  function getPolygon() {
    const center = getCenter();
    const { width, height } = getSize();
    return getShape().getPolygon(center, width, height, getRotation());
  }

  return {
    collidesWith(other) {
      return getCollision(
        getPolygon(),
        other.getPolygon(),
        getCenter(),
        other.getCenter(),
      );
    },
    getCenter,
    getPolygon,
  };
}

function resolveAllCollisions() {
  playthings.forEach((plaything) => plaything.bounceOffWalls());

  for (let pass = 0; pass < playthings.length; pass++) {
    let foundCollision = false;

    for (let index = 0; index < playthings.length; index++) {
      for (let next = index + 1; next < playthings.length; next++) {
        if (playthings[index].resolveCollision(playthings[next])) {
          foundCollision = true;
        }
      }
    }

    playthings.forEach((plaything) => plaything.bounceOffWalls());
    if (!foundCollision) {
      return;
    }
  }
}

const animationScheduler = createAnimationScheduler(resolveAllCollisions);

class Plaything {
  constructor(element) {
    this.element = element;
    this.shapeIndex = Math.max(0, SHAPES.indexOf(element.dataset.shape));
    const tapVariant = TAP_VARIANTS[element.dataset.tap];
    this.tapVariant = tapVariant || TAP_VARIANTS.single;
    const randomRotation = Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2;
    this.rotation = SHAPES[this.shapeIndex] === 'pill'
      ? Math.PI / 2 : randomRotation;
    this.squarePointerSide = this.rotation > 0 ? 'left' : 'right';
    this.shade = document.createElement('span');
    this.shade.className = 'shade';
    this.element.appendChild(this.shade);
    this.element.setAttribute('aria-label', this.tapVariant.label);
    this.bubble = document.createElement('output');
    this.bubble.className = 'tap-bubble';
    this.bubble.innerText = this.tapVariant.instruction;
    arena.appendChild(this.bubble);
    this.alwaysShowBubble =
      window.matchMedia('(max-width: 600px)').matches;
    this.pointerInside = false;
    this.activePointerCount = 0;
    this.bubbleTimer = null;
    this.element.addEventListener('pointerenter', () => {
      this.pointerInside = true;
      this.updateBubbleVisibility();
    });
    this.element.addEventListener('pointerleave', () => {
      this.pointerInside = false;
      this.updateBubbleVisibility();
    });
    this.updateBubbleVisibility();
    this.updateShape();
    this.scale = 1;
    this.hitbox = createHitbox({
      getShape: () => COLLISION_SHAPES[SHAPES[this.shapeIndex]],
      getBounds: () => this.element.getBoundingClientRect(),
      getSize: () => ({
        width: this.element.offsetWidth * this.scale,
        height: this.element.offsetHeight * this.scale,
      }),
      getRotation: () => this.rotation,
    });
    this.x = 0;
    this.y = 0;
    this.velocityX = 0;
    this.velocityY = 0;
    this.colorIndex = 0;
    this.momentum = false;
    this.geometryChanged = false;
    this.activeTimer = null;
    this.animate = false;

    this.addTracking();
    this.addGestures();
    this.render();
  }

  addTracking() {
    region.addGesture(new westures.Track(
      this.element,
      (data) => {
        this.activePointerCount =
          data.phase === 'cancel' ? 0 : data.active.length;
        this.updateBubbleVisibility();
        if (data.phase === 'start') {
          announcedGestures.clear();
          window.clearTimeout(this.activeTimer);
          this.element.classList.add('is-active');
          this.momentum = false;
          this.setAnimating(true);
        } else if (
          (data.phase === 'end' || data.phase === 'cancel') &&
          this.activePointerCount === 0
        ) {
          window.clearTimeout(this.activeTimer);
          this.activeTimer = window.setTimeout(() => {
            this.element.classList.remove('is-active');
          }, SHADOW_HIDE_DELAY);
          this.setAnimating(this.momentum || this.geometryChanged);
        }
      },
      { phases: ['start', 'end', 'cancel'] },
    ));
  }

  addGestures() {
    region.addGesture(new westures.Pan(
      this.element,
      (data) => {
        announce('PAN');
        this.x += data.translation.x;
        this.y += data.translation.y;
        this.markGeometryChanged();
      },
      { disableKeys: ['ctrlKey'] },
    ));

    region.addGesture(new westures.Pinch(
      this.element,
      (data) => {
        announce('PINCH');
        this.setScale(this.scale * data.scale);
        this.markGeometryChanged();
      },
      { disableKeys: ['ctrlKey'] },
    ));

    region.addGesture(new westures.Rotate(
      this.element,
      (data) => {
        announce('ROTATE');
        this.rotation += data.rotation;
        this.markGeometryChanged();
      },
    ));

    region.addGesture(new westures.Swipe(
      this.element,
      (data) => {
        announce('SWIPE');
        const velocity = Math.min(data.velocity, MAX_VELOCITY);
        this.velocityX = velocity * Math.cos(data.direction) * SWIPE_MULTIPLIER;
        this.velocityY = velocity * Math.sin(data.direction) * SWIPE_MULTIPLIER;
        this.startMomentum();
      },
    ));

    region.addGesture(new westures.Swivel(
      this.element,
      (data) => {
        announce('SWIVEL');
        this.rotation += data.rotation;
        this.markGeometryChanged();
      },
      {
        enableKeys: ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    region.addGesture(new westures.Pull(
      this.element,
      (data) => {
        announce('PULL');
        this.setScale(this.scale * data.scale);
        this.markGeometryChanged();
      },
      {
        enableKeys: ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    region.addGesture(new westures.Tap(
      this.element,
      () => {
        const offset = 1 + Math.floor(Math.random() * (COLORS.length - 1));
        this.colorIndex = (this.colorIndex + offset) % COLORS.length;
        this.element.style.backgroundColor = COLORS[this.colorIndex];
        announce(this.tapVariant.label);
      },
      this.tapVariant.options,
    ));

    region.addGesture(new westures.Press(
      this.element,
      () => {
        this.shapeIndex = (this.shapeIndex + 1) % SHAPES.length;
        this.updateShape();
        this.markGeometryChanged();
        announce('PRESS');
      },
    ));
  }

  setScale(scale) {
    this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
  }

  updateShape() {
    const shape = SHAPES[this.shapeIndex];
    this.element.classList.remove(...SHAPE_CLASSES, ...POINTER_CLASSES);
    if (shape !== 'circle') {
      this.element.classList.add(`is-${shape}`);
    }
    if (shape === 'square') {
      this.element.classList.add(`square-pointer-${this.squarePointerSide}`);
    }
  }

  setAnimating(animate) {
    this.animate = animate;
    if (animate) {
      animationScheduler.add(this);
    } else {
      animationScheduler.remove(this);
    }
  }

  markGeometryChanged() {
    this.geometryChanged = true;
  }

  needsPhysics() {
    return this.momentum || this.geometryChanged;
  }

  clearGeometryChanged() {
    this.geometryChanged = false;
  }

  step(frameScale) {
    if (!this.momentum) {
      return;
    }

    this.x += this.velocityX * frameScale;
    this.y += this.velocityY * frameScale;
    this.markGeometryChanged();
    this.velocityX = reduce(this.velocityX, frameScale);
    this.velocityY = reduce(this.velocityY, frameScale);
  }

  stopIfIdle() {
    if (this.momentum && this.velocityX === 0 && this.velocityY === 0) {
      this.momentum = false;
    }
    if (
      !this.momentum &&
      this.activePointerCount === 0 &&
      !this.geometryChanged
    ) {
      this.setAnimating(false);
    }
  }

  render() {
    this.element.style.transform =
      `translate(${this.x}px, ${this.y}px) ` +
      `rotate(${this.rotation}rad) scale(${this.scale})`;
    if (this.bubble.classList.contains('is-visible')) {
      this.updateBubble();
    }
  }

  updateBubbleVisibility() {
    window.clearTimeout(this.bubbleTimer);
    this.bubble.classList.remove('is-visible');

    const shouldShow = this.alwaysShowBubble || this.pointerInside;
    if (!shouldShow || this.activePointerCount > 0) {
      return;
    }

    this.bubbleTimer = window.setTimeout(() => {
      if (shouldShow && this.activePointerCount === 0) {
        this.bubble.classList.add('is-visible');
        this.updateBubble();
      }
    }, HOVER_DELAY);
  }

  updateBubble() {
    const arenaBounds = arena.getBoundingClientRect();
    const objectBounds = this.element.getBoundingClientRect();
    this.bubble.style.left =
      `${objectBounds.left + objectBounds.width / 2 - arenaBounds.left}px`;
    this.bubble.style.top =
      `${objectBounds.top - arenaBounds.top - 10}px`;
  }

  startMomentum() {
    this.momentum = true;
    this.setAnimating(true);
  }

  bounceOffWalls() {
    this.render();
    const arenaBounds = arena.getBoundingClientRect();
    const objectBounds = this.element.getBoundingClientRect();

    if (objectBounds.left < arenaBounds.left) {
      this.x += arenaBounds.left - objectBounds.left;
      this.velocityX = Math.abs(this.velocityX) * BOUNCE;
      this.markGeometryChanged();
    } else if (objectBounds.right > arenaBounds.right) {
      this.x -= objectBounds.right - arenaBounds.right;
      this.velocityX = -Math.abs(this.velocityX) * BOUNCE;
      this.markGeometryChanged();
    }

    if (objectBounds.top < arenaBounds.top) {
      this.y += arenaBounds.top - objectBounds.top;
      this.velocityY = Math.abs(this.velocityY) * BOUNCE;
      this.markGeometryChanged();
    } else if (objectBounds.bottom > arenaBounds.bottom) {
      this.y -= objectBounds.bottom - arenaBounds.bottom;
      this.velocityY = -Math.abs(this.velocityY) * BOUNCE;
      this.markGeometryChanged();
    }
  }

  resolveCollision(other) {
    this.render();
    other.render();
    const collision = this.hitbox.collidesWith(other.hitbox);
    if (!collision) {
      return false;
    }

    const { normal, depth } = collision;
    this.x += normal.x * depth / 2;
    this.y += normal.y * depth / 2;
    other.x -= normal.x * depth / 2;
    other.y -= normal.y * depth / 2;
    this.markGeometryChanged();
    other.markGeometryChanged();

    const relativeVelocity =
      (this.velocityX - other.velocityX) * normal.x +
      (this.velocityY - other.velocityY) * normal.y;
    if (relativeVelocity < 0) {
      const impulse = -relativeVelocity * BOUNCE;
      this.velocityX += normal.x * impulse;
      this.velocityY += normal.y * impulse;
      other.velocityX -= normal.x * impulse;
      other.velocityY -= normal.y * impulse;
      if (this.activePointerCount === 0) {
        this.startMomentum();
      }
      if (other.activePointerCount === 0) {
        other.startMomentum();
      }
    }

    this.render();
    other.render();
    other.bounceOffWalls();
    return true;
  }
}

objects.forEach((object) => playthings.push(new Plaything(object)));
