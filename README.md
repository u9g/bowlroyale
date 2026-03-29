# Bowl Royale

[Play the demo](https://u9g.github.io/bowlroyale/)

A 3D bowling game built with SvelteKit, Three.js, and cannon-es physics.

Swipe to bowl, aim for strikes, and play a full 10-frame game with realistic pin physics and a pinsetter machine animation.

## Features

- 3D bowling lane with realistic bowling alley environment
- Swipe-based controls for speed, direction, and spin
- Full 10-frame scoring with strikes, spares, and the 10th frame bonus
- Physics-driven pin collisions with top-heavy pins and chain reactions
- Animated pinsetter sweep bar and pin lowering
- Neighboring lanes with decorative pins, seating, ball returns, and score screens

## Development

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

## Tech Stack

- [SvelteKit](https://svelte.dev/docs/kit) with TypeScript
- [Three.js](https://threejs.org/) for 3D rendering
- [cannon-es](https://pmndrs.github.io/cannon-es/) for physics simulation
- [Tailwind CSS](https://tailwindcss.com/) for styling
- Deployed to GitHub Pages via GitHub Actions
