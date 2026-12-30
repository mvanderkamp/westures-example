'use strict';

const { FRAME_DURATION } = require('./constants');

// All moving objects share one RAF loop so physics and rendering stay in sync.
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

    // Substeps keep collision resolution stable when a frame runs slowly.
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

module.exports = createAnimationScheduler;
