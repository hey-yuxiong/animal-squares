/**
 * Render assembly: the Render class (js/ui/renderer.js) plus every drawing mixin.
 * Same exports as the former js/render.js: { Render, COLORS, ANIMAL_NAMES, CLASSIC_ANIMALS }.
 */
var theme = require('./theme.js');
var Render = require('./renderer.js').Render;

// Shared widgets
require('./mascot.js');
require('./background.js');
require('./icons.js');
require('./buttons.js');
require('./popup.js');
require('./stars.js');
require('./effects.js');
require('./animals.js');
// Scene views
require('../scenes/nav-view.js');
require('../scenes/home-view.js');
require('../scenes/level-view.js');
require('../scenes/poly-view.js');
require('../scenes/win-view.js');
require('../scenes/daily-view.js');
require('../scenes/level-select-view.js');
require('../scenes/collection-view.js');
require('../scenes/settings-view.js');

module.exports = {
  Render: Render,
  COLORS: theme.COLORS,
  ANIMAL_NAMES: theme.ANIMAL_NAMES,
  CLASSIC_ANIMALS: theme.CLASSIC_ANIMALS
};
