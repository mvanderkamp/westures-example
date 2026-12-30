'use strict';

// Collision detection uses the Separating Axis Theorem (SAT).
// Reference: https://dyn4j.org/2010/01/sat/

// Shapes define local geometry; callers apply position, scale, and rotation.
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

// Returns the minimum collision direction and penetration depth.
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

module.exports = { COLLISION_SHAPES, getCollision };
