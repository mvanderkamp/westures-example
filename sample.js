'use strict';

const westures = require('westures');
const region = new westures.Region();
const arena = document.querySelector('#arena');
const readout = document.querySelector('#gesture-readout');
const objects = document.querySelectorAll('.object');
const playthings = [];

const SIXTY_FPS = 1000 / 60;
const FRICTION = 0.95;
const BOUNCE = 0.85;
const SWIPE_MULTIPLIER = 7;
const MAX_VELOCITY = 7;
const SHAPES = ['circle', 'square', 'oval', 'pill'];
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
];

function reduce(value) {
  value *= FRICTION;
  return Math.abs(value) < 0.1 ? 0 : value;
}

function announce(gesture, event) {
  const modifier = event && event.ctrlKey ? 'CTRL + ' : '';
  readout.innerText = `${modifier}${gesture}`;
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
    axis:    collisionAxis,
    overlap: smallestOverlap,
  };
}

class Plaything {
  constructor(element) {
    this.element = element;
    this.rotation = Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2;
    this.shapeIndex = Math.max(0, SHAPES.indexOf(element.dataset.shape));
    this.squarePointerSide = this.rotation > 0 ? 'left' : 'right';
    this.shade = document.createElement('span');
    this.shade.className = 'shade';
    this.element.appendChild(this.shade);
    if (this.shapeIndex > 0) {
      this.element.classList.add(`is-${SHAPES[this.shapeIndex]}`);
    }
    if (SHAPES[this.shapeIndex] === 'square') {
      this.element.classList.add(`square-pointer-${this.squarePointerSide}`);
    }
    this.scale = 1;
    this.x = 0;
    this.y = 0;
    this.velocityX = 0;
    this.velocityY = 0;
    this.colorIndex = 0;
    this.swipeInterval = null;
    this.animate = false;
    this.updateFn = this.update.bind(this);
    this.swipeFn = this.swipeAnimation.bind(this);

    this.addTracking();
    this.addGestures();
    this.update();
  }

  addTracking() {
    region.addGesture(new westures.Track(
      this.element,
      (data) => {
        this.element.classList.toggle('is-active', data.active.length > 0);
        if (data.phase === 'start') {
          this.animate = true;
          window.requestAnimationFrame(this.updateFn);
          clearInterval(this.swipeInterval);
        } else if (data.phase === 'end' && data.active.length === 0) {
          this.animate = false;
        }
      },
      { phases: ['start', 'end'] },
    ));
  }

  addGestures() {
    region.addGesture(new westures.Pan(
      this.element,
      (data) => {
        announce('PAN', data.event);
        this.x += data.translation.x;
        this.y += data.translation.y;
        this.resolveCollisions();
      },
      { disableKeys: ['ctrlKey'] },
    ));

    region.addGesture(new westures.Pinch(
      this.element,
      (data) => {
        announce('PINCH', data.event);
        this.scale = Math.max(0.65, Math.min(1.8, this.scale * data.scale));
      },
    ));

    region.addGesture(new westures.Rotate(
      this.element,
      (data) => {
        announce('ROTATE', data.event);
        this.rotation += data.rotation;
      },
    ));

    region.addGesture(new westures.Swipe(
      this.element,
      (data) => {
        announce('SWIPE', data.event);
        const velocity = Math.min(data.velocity, MAX_VELOCITY);
        this.velocityX = velocity * Math.cos(data.direction) * SWIPE_MULTIPLIER;
        this.velocityY = velocity * Math.sin(data.direction) * SWIPE_MULTIPLIER;
        this.startMomentum();
      },
    ));

    region.addGesture(new westures.Swivel(
      this.element,
      (data) => {
        announce('SWIVEL', data.event);
        this.rotation += data.rotation;
      },
      {
        enableKeys:  ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    region.addGesture(new westures.Pull(
      this.element,
      (data) => {
        announce('PULL', data.event);
        this.scale = Math.max(0.65, Math.min(1.8, this.scale * data.scale));
      },
      {
        enableKeys:  ['ctrlKey'],
        pivotCenter: this.element,
      },
    ));

    region.addGesture(new westures.Tap(
      this.element,
      () => {
        this.colorIndex = (this.colorIndex + 1) % COLORS.length;
        this.element.style.backgroundColor = COLORS[this.colorIndex];
        announce('TAP');
      },
    ));

    region.addGesture(new westures.Press(
      this.element,
      () => {
        this.shapeIndex = (this.shapeIndex + 1) % SHAPES.length;
        this.element.classList.remove(
          'is-square',
          'is-oval',
          'is-pill',
          'square-pointer-left',
          'square-pointer-right',
        );
        if (this.shapeIndex > 0) {
          this.element.classList.add(`is-${SHAPES[this.shapeIndex]}`);
        }
        if (SHAPES[this.shapeIndex] === 'square') {
          const pointerClass = `square-pointer-${this.squarePointerSide}`;
          this.element.classList.add(pointerClass);
        }
        announce('PRESS');
      },
    ));
  }

  update() {
    this.render();
    if (this.animate) {
      window.requestAnimationFrame(this.updateFn);
    }
  }

  render() {
    this.element.style.transform =
      `translate(${this.x}px, ${this.y}px) ` +
      `rotate(${this.rotation}rad) scale(${this.scale})`;
  }

  swipeAnimation() {
    this.x += this.velocityX;
    this.y += this.velocityY;
    this.velocityX = reduce(this.velocityX);
    this.velocityY = reduce(this.velocityY);
    this.bounceOffWalls();
    this.resolveCollisions();
    this.bounceOffWalls();
    if (this.velocityX === 0 && this.velocityY === 0) {
      clearInterval(this.swipeInterval);
      this.swipeInterval = null;
    }
    window.requestAnimationFrame(this.updateFn);
  }

  startMomentum() {
    this.animate = true;
    clearInterval(this.swipeInterval);
    this.swipeInterval = setInterval(this.swipeFn, SIXTY_FPS);
    window.requestAnimationFrame(this.updateFn);
  }

  bounceOffWalls() {
    this.render();
    const arenaBounds = arena.getBoundingClientRect();
    const objectBounds = this.element.getBoundingClientRect();

    if (objectBounds.left < arenaBounds.left) {
      this.x += arenaBounds.left - objectBounds.left;
      this.velocityX = Math.abs(this.velocityX) * BOUNCE;
    } else if (objectBounds.right > arenaBounds.right) {
      this.x -= objectBounds.right - arenaBounds.right;
      this.velocityX = -Math.abs(this.velocityX) * BOUNCE;
    }

    if (objectBounds.top < arenaBounds.top) {
      this.y += arenaBounds.top - objectBounds.top;
      this.velocityY = Math.abs(this.velocityY) * BOUNCE;
    } else if (objectBounds.bottom > arenaBounds.bottom) {
      this.y -= objectBounds.bottom - arenaBounds.bottom;
      this.velocityY = -Math.abs(this.velocityY) * BOUNCE;
    }
  }

  resolveCollisions() {
    this.render();
    const current = this.element.getBoundingClientRect();
    const currentCenter = {
      x: current.left + current.width / 2,
      y: current.top + current.height / 2,
    };
    const currentPolygon = this.getCollisionPolygon(currentCenter);

    playthings.forEach((other) => {
      if (other === this) {
        return;
      }

      const target = other.element.getBoundingClientRect();
      const targetCenter = {
        x: target.left + target.width / 2,
        y: target.top + target.height / 2,
      };
      const collision = getCollision(
        currentPolygon,
        other.getCollisionPolygon(targetCenter),
        currentCenter,
        targetCenter,
      );
      if (!collision) {
        return;
      }

      const { axis, overlap } = collision;
      const normalX = axis.x;
      const normalY = axis.y;
      this.x += normalX * overlap / 2;
      this.y += normalY * overlap / 2;
      other.x -= normalX * overlap / 2;
      other.y -= normalY * overlap / 2;

      const relativeVelocity =
        (this.velocityX - other.velocityX) * normalX +
        (this.velocityY - other.velocityY) * normalY;
      if (relativeVelocity < 0) {
        const impulse = -relativeVelocity * BOUNCE;
        this.velocityX += normalX * impulse;
        this.velocityY += normalY * impulse;
        other.velocityX -= normalX * impulse;
        other.velocityY -= normalY * impulse;
        if (!other.swipeInterval) {
          other.startMomentum();
        }
      }

      this.render();
      other.render();
      other.bounceOffWalls();
    });
  }

  getCollisionPolygon(center) {
    const shape = SHAPES[this.shapeIndex];
    // Each shape branch assigns the complete polygon.
    // eslint-disable-next-line init-declarations
    let points;

    if (shape === 'circle') {
      const { offsetWidth, offsetHeight } = this.element;
      const halfSize = Math.min(offsetWidth, offsetHeight) * this.scale / 2;
      points = Array.from({ length: 16 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 16;
        return { x: Math.cos(angle) * halfSize, y: Math.sin(angle) * halfSize };
      });
    } else if (shape === 'oval') {
      const halfWidth = this.element.offsetWidth * this.scale / 2;
      const halfHeight = this.element.offsetHeight * this.scale / 2;
      points = Array.from({ length: 16 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 16;
        return {
          x: Math.cos(angle) * halfWidth,
          y: Math.sin(angle) * halfHeight,
        };
      });
    } else if (shape === 'pill') {
      const halfWidth = this.element.offsetWidth * this.scale / 2;
      const halfHeight = this.element.offsetHeight * this.scale / 2;
      const endRadius = halfHeight;
      const straightHalf = halfWidth - endRadius;
      points = [];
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
    } else if (shape === 'blob') {
      const { offsetWidth, offsetHeight } = this.element;
      const halfSize = Math.min(offsetWidth, offsetHeight) * this.scale / 2;
      points = [
        { x: 0, y: -halfSize * 0.84 },
        { x: halfSize * 0.48, y: -halfSize * 0.74 },
        { x: halfSize * 0.86, y: -halfSize * 0.28 },
        { x: halfSize * 0.92, y: halfSize * 0.3 },
        { x: halfSize * 0.66, y: halfSize * 0.82 },
        { x: -halfSize * 0.08, y: halfSize * 0.94 },
        { x: -halfSize * 0.7, y: halfSize * 0.68 },
        { x: -halfSize * 0.9, y: halfSize * 0.08 },
        { x: -halfSize * 0.62, y: -halfSize * 0.62 },
      ];
    } else {
      const { offsetWidth, offsetHeight } = this.element;
      const halfSize = Math.min(offsetWidth, offsetHeight) * this.scale / 2;
      points = [
        { x: -halfSize, y: -halfSize },
        { x: halfSize, y: -halfSize },
        { x: halfSize, y: halfSize },
        { x: -halfSize, y: halfSize },
      ];
    }

    return points.map((point) => ({
      x: center.x + point.x * Math.cos(this.rotation) -
        point.y * Math.sin(this.rotation),
      y: center.y + point.x * Math.sin(this.rotation) +
        point.y * Math.cos(this.rotation),
    }));
  }
}

objects.forEach((object) => playthings.push(new Plaything(object)));
