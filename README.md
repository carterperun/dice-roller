# Dice Roller

Open `index.html` in Firefox or Chrome. The roller works offline with no build step. To serve it on a website, keep the HTML, CSS, JavaScript, `vine-boom.mp3` and `vendor/` files together. A deployment under `/dice-roller/` includes a link back to the site’s home page.

## Rolling

- Start with one d20 or use **Clear all** to build a different roll. Tap a die to add it. Use the quantity buttons, type a count, or right-click a die to remove one.
- Set the modifier and press **Roll dice** or **Space**. For example, two d6, one d8 and a modifier of 3 roll together as `2d6 + 1d8 + 3`.
- **Roll d20** leaves the dice in the builder intact. Use the adjacent **− / +** controls or enter a modifier directly; both modifier fields stay in sync. Press Enter in the quick modifier to roll a d20. Check **Advantage** or **Disadvantage** to keep the higher or lower of two d20s. Clear the check for a normal roll. These options also apply to **Roll dice** when the builder contains exactly one d20.
- Only the kept d20 triggers a natural 20 (confetti) or natural 1 (a frown and, with dice sounds on, a boom). The modifier is applied once, after choosing the die.
- Select the bookmark beside **Dice** and **Saved** to name a combination and choose its dice color. Tap a row in **Saved** to roll it with its modifier, color and d20 mode. Use the pencil to rename, recolor, replace the dice with the current setup, or delete it. Combinations are stored in this browser.
- Select the line under the total for individual faces and subtotals. **History → Reroll** makes a fresh throw with a previous combination.
- Drag the tray or focus it and use the arrow keys. Double-click, press **Home** while the tray has focus, or select **Level tray** to reset. Tilt influences the next throw and any dice in motion.
- Choose a finish from **Dice color**. Your selection and up to 50 recent rolls stay in the current browser for this site. The offline copy has separate storage.

The tray supports up to 100 dice. A d100 rolls a pair of ten-sided dice; `00` and `0` together mean 100. Results come from the settled dice, including the apex of a d4. Reduced motion runs the same simulation without the rolling animation.

## Source

`roller.js` manages inputs, history and results. `d20.js` resolves checks and plays the reactions, including the bundled [Vine boom clip](https://www.myinstants.com/media/sounds/vine-boom.mp3). `combos.js` handles saved combinations. `physics.js` handles rigid-body simulation. `dice.js`, `finishes.js`, `interiors.js`, `tray.js` and `landscape.js` draw the dice and scene. Canvas 2D is used when WebGL 2 is unavailable.

The bundled [Three.js](https://threejs.org/) r170 library is distributed under the [MIT license](vendor/THREE-LICENSE.txt).
