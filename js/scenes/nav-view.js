/**
 * The one corner home/back sticker (Render mixin). Pages call drawNavButton only;
 * the icon comes from nav.getNavButton (depth 2 → house, depth ≥ 3 → ‹), never per-page if/else.
 * Icon-only — no parent-page caption under the chevron.
 *
 * Also: drawCornerHintsChip — the ONE top-right 提示 bulb (same as home), hit id defaults to hints_chip.
 */
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var getNavButton = require('./nav.js').getNavButton;

/**
 * nav: { kind } from getNavButton. Falls back to the static mapping for `page`
 * when the scene manager has not supplied render.nav (e.g. previews).
 */
Render.prototype.drawNavButton = function (x, y, size, id, page) {
  var nav = (this.nav && this.nav.page === page) ? this.nav : getNavButton(page, null);
  this.drawIconButton(x, y, size, COLORS.orange, id, function (gx, gy, gs) {
    if (nav.kind === 'home') this.drawFluentHomeIcon(gx, gy, gs, COLORS.orangeDeep);
    else this.drawFluentBackIcon(gx, gy, gs, COLORS.orangeDeep);
  });
  return nav;
};

/**
 * Top-right 提示 inventory chip — same spot / look / tap as home.
 * hitId: 'welcome_hints' on home; 'hints_chip' everywhere else (both → openHintsInfo).
 * Returns { x, y, size } so callers can reserve title room.
 */
Render.prototype.drawCornerHintsChip = function (wallet, hitId) {
  var iconPos = this.cornerIconPos();
  var size = iconPos.size || 46;
  var rightLimit = iconPos.rightLimit != null ? iconPos.rightLimit : (this.W - iconPos.x);
  var x = rightLimit - size;
  var y = iconPos.y;
  var hints = wallet && wallet.hints != null ? wallet.hints : 0;
  var empty = !(hints > 0);
  this.drawIconButton(x, y, size, COLORS.orange, hitId || 'hints_chip', function (gx, gy, gs) {
    this.drawFluentBulbPlusIcon(gx, gy, gs, COLORS.orangeDeep, COLORS.orange);
  }, { text: hints, bg: empty ? COLORS.danger : COLORS.orange });
  return { x: x, y: y, size: size };
};
