'use strict';

const { getCollision } = require('./collision');

// Bridges live element geometry to collision detection. Physics response
// remains with Plaything so this helper stays focused on measurement.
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

module.exports = createHitbox;
