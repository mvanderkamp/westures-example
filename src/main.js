'use strict';

const westures = require('westures');
const createAnimationScheduler = require('./animation-scheduler');
const Plaything = require('./plaything');

const region = new westures.Region();
const arena = document.querySelector('#arena');
const readout = document.querySelector('#gesture-readout');
const objects = document.querySelectorAll('.object');
const playthings = [];
const announcedGestures = new Set();

// The readout aggregates gestures from the current pointer interaction.
function announce(gesture) {
  announcedGestures.add(gesture);
  readout.innerText = [...announcedGestures].join(' + ');
}

function resolveAllCollisions() {
  playthings.forEach((plaything) => plaything.bounceOffWalls());

  // Repeated passes settle chains of overlapping objects and wall rebounds.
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
const dependencies = {
  announce,
  animationScheduler,
  arena,
  clearAnnouncements: () => announcedGestures.clear(),
  region,
};

objects.forEach((object) => {
  playthings.push(new Plaything(object, dependencies));
});
