# Westures Example

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/mvanderkamp/westures-example/blob/main/LICENSE)

An interactive browser demo for the [Westures](https://github.com/mvanderkamp/westures) gesture library.

The demo includes examples of:

- Tap and press gestures
- Pan, pinch, rotate, swivel, and pull gestures
- Swipe momentum
- Multi-gesture combinations
- Configurable tap timing and tap counts

## Run locally

Install the dependencies, then start a local server:

```sh
npm install --ignore-scripts
npm start
```

Open the URL printed by `http-server` in a browser. Touch-enabled devices can use the gesture controls directly; on desktop, hold `Ctrl` to try the combined swivel and pull interactions.

## Project structure

- `sample.js` - Demo setup and gesture examples
- `index.html` - Demo page and styling
- `dist/` - build output for testing and deployment
