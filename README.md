# Westures Playground

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/mvanderkamp/westures-example/blob/main/LICENSE)

An interactive browser playground for the [Westures](https://github.com/mvanderkamp/westures) gesture library.

Play with three identical, deliberately asymmetric objects and watch the recognized gesture appear above the arena:

- Drag
- Pinch
- Rotate
- Flick
- Tap and press
- Hold `Ctrl` while dragging to swivel
- Hold `Ctrl` while pinching to pull

## Run locally

Install the dependencies and build the demo:

```sh
npm install --ignore-scripts
npm run build
```

Open `index.html` in a browser. The objects work with touch and pointer input.

## Project structure

- `sample.js` - Parcel entry point
- `src/` - Gesture setup, object behavior, animation, and collision modules
- `index.html` - Demo page and styling
- `dist/` - build output for testing and deployment
