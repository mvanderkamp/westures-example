'use strict';

const westures = require('westures');
const { COLLISION_SHAPES } = require('./collision');
const createHitbox = require('./hitbox');
const {
  BOUNCE,
  COLORS,
  HOVER_DELAY,
  MAX_SCALE,
  MAX_VELOCITY,
  MIN_SCALE,
  FRICTION,
  MIN_VELOCITY,
  POINTER_CLASSES,
  SHADOW_HIDE_DELAY,
  SHAPE_CLASSES,
  SHAPES,
  SWIPE_MULTIPLIER,
  TAP_VARIANTS,
} = require('./constants');

function reduce(value, frameScale) {
  value *= Math.pow(FRICTION, frameScale);
  return Math.abs(value) < MIN_VELOCITY ? 0 : value;
}

class Plaything {
  constructor(
    element,
    { announce, animationScheduler, arena, clearAnnouncements, region },
  ) {
    this.element = element;
    this.arena = arena;
    this.announce = announce;
    this.clearAnnouncements = clearAnnouncements;
    this.animationScheduler = animationScheduler;
    this.region = region;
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
    this.addTracking();
    this.addGestures();
    this.render();
  }

  addTracking() {
    // Track owns the interaction lifecycle; gesture handlers only update state.
    this.region.addGesture(new westures.Track(
      this.element,
      (data) => {
        this.activePointerCount =
          data.phase === 'cancel' ? 0 : data.active.length;
        this.updateBubbleVisibility();
        if (data.phase === 'start') {
          this.clearAnnouncements();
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
    this.region.addGesture(new westures.Pan(
      this.element,
      (data) => {
        this.announce('PAN');
        this.x += data.translation.x;
        this.y += data.translation.y;
        this.markGeometryChanged();
      },
      { disableKeys: ['ctrlKey'] },
    ));

    this.region.addGesture(new westures.Pinch(
      this.element,
      (data) => {
        this.announce('PINCH');
        this.setScale(this.scale * data.scale);
        this.markGeometryChanged();
      },
      { disableKeys: ['ctrlKey'] },
    ));

    this.region.addGesture(new westures.Rotate(
      this.element,
      (data) => {
        this.announce('ROTATE');
        this.rotation += data.rotation;
        this.markGeometryChanged();
      },
    ));

    this.region.addGesture(new westures.Swipe(
      this.element,
      (data) => {
        this.announce('SWIPE');
        const velocity = Math.min(data.velocity, MAX_VELOCITY);
        this.velocityX = velocity * Math.cos(data.direction) *
          SWIPE_MULTIPLIER;
        this.velocityY = velocity * Math.sin(data.direction) *
          SWIPE_MULTIPLIER;
        this.startMomentum();
      },
    ));

    this.region.addGesture(new westures.Swivel(
      this.element,
      (data) => {
        this.announce('SWIVEL');
        this.rotation += data.rotation;
        this.markGeometryChanged();
      },
      {
        enableKeys: ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    this.region.addGesture(new westures.Pull(
      this.element,
      (data) => {
        this.announce('PULL');
        this.setScale(this.scale * data.scale);
        this.markGeometryChanged();
      },
      {
        enableKeys: ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    this.region.addGesture(new westures.Tap(
      this.element,
      () => {
        const offset = 1 + Math.floor(Math.random() * (COLORS.length - 1));
        this.colorIndex = (this.colorIndex + offset) % COLORS.length;
        this.element.style.backgroundColor = COLORS[this.colorIndex];
        this.announce(this.tapVariant.label);
      },
      this.tapVariant.options,
    ));

    this.region.addGesture(new westures.Press(
      this.element,
      () => {
        this.shapeIndex = (this.shapeIndex + 1) % SHAPES.length;
        this.updateShape();
        this.markGeometryChanged();
        this.announce('PRESS');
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
    if (animate) {
      this.animationScheduler.add(this);
    } else {
      this.animationScheduler.remove(this);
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
    const arenaBounds = this.arena.getBoundingClientRect();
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
    // Render first so bounds include the latest position and transform.
    this.render();
    const arenaBounds = this.arena.getBoundingClientRect();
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

module.exports = Plaything;
