# SnapGrass — Grass Ball Slide Puzzle

A vibrant HTML5 soccer grass-painting slide puzzle game with a **live top-center circular selfie camera bubble**, designed for mobile portrait viewports and easy sharing on Snapchat / web browsers.

## Play Live

Once GitHub Pages is deployed:
**https://kunalyadawkunalyadaw42-debug.github.io/snapgrass-puzzle/**

## Features

- **Smooth rounded-union maze & lush sparkling grass** with twinkling white 4-point stars
- **Live circular selfie camera bubble** centered above `LEVEL X` (`getUserMedia`, front/rear camera flip, mirror preview, clean `CAM` fallback)
- **20 BFS-verified solvable levels** including featured stages **Level 16 (`Twin Pillars`)** and **Level 17 (`Winding Pitch`)**
- **Controls:** Touch swipe (continuous drag chaining), mouse drag, or keyboard arrow keys / `WASD` (`R` restart, `H` hint)
- **Built-in BFS Hint solver** that highlights the optimal next move
- **Synthesized Web Audio SFX** (zero external audio assets)
- **Level Complete celebration** with confetti, 3-star rating, Trophy/Levels modal, and **Save Snap Photo** PNG export

## Note on Snapchat

Camera access (`getUserMedia`) requires **HTTPS** — GitHub Pages serves this game over HTTPS automatically, so you can open or share the link inside Snapchat's in-app browser / Story link. (To publish directly onto Snapchat's native camera carousel as a Lens, you would port the logic to **Lens Studio**.)
