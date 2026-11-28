# Sandbox Koi — Physics Lab

First playable browser prototype for a new 2D physics sandbox.

## Run

Open `index.html` in a modern browser. It is self-contained and does not require external libraries or network access.

## Prototype features

- Gravity and basic linear/angular motion
- Dynamic box and circle bodies
- Circle-circle, circle-box, and oriented box-box collision detection
- Impulse-based collision response with restitution and friction
- Pointer/touch dragging with release velocity
- Spawn boxes, balls, and planks; reset scene

## Current limitations

This is an early custom physics implementation, not a port of Armor Sandbox's engine. The next iterations should add stable constraints/joints, better contact manifolds, sleeping, material tuning, fixed-step timing, object tools, and Android packaging. Collision edge cases and performance still need device testing.
