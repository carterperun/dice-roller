# Dice Roller

Open `index.html` in Firefox or Chrome. The roller works offline with no build step. To serve it on a website, keep the HTML, CSS, JavaScript and `vendor/` files together. A deployment under `/dice-roller/` includes a link back to the site’s home page.

## Rolling

- Start with one d20 or use **Clear all** to build a different roll. Tap a die to add it. Use the quantity buttons, type a count, or right-click a die to remove one.
- Set the modifier and press **Roll dice** or **Space**. For example, two d6, one d8 and a modifier of 3 roll together as `2d6 + 1d8 + 3`.
- Select the line under the total for individual faces and subtotals. **History → Reroll** makes a fresh throw with a previous combination.
- Drag the tray or focus it and use the arrow keys. Double-click, press **Home** while the tray has focus, or select **Level tray** to reset. Tilt influences the next throw and any dice in motion.
- Choose a finish from **Dice color**. Your selection and up to 50 recent rolls stay in the current browser for this site. The offline copy has separate storage.

The tray supports up to 100 dice. A d100 rolls a pair of ten-sided dice; `00` and `0` together mean 100. Results come from the settled dice, including the apex of a d4. Reduced motion runs the same simulation without the rolling animation.

## Source

`roller.js` manages inputs, history and results. `physics.js` handles rigid-body simulation. `dice.js`, `finishes.js`, `interiors.js`, `tray.js` and `landscape.js` draw the dice and scene. Canvas 2D is used when WebGL 2 is unavailable.

The bundled [Three.js](https://threejs.org/) r170 library is distributed under the [MIT license](vendor/THREE-LICENSE.txt).
