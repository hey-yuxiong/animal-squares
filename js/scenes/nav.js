/**
 * Layered navigation — the ONE place that knows each page's parent.
 *
 * NAV_PARENT: page → parent page (string, or fn(state) for dynamic parents).
 * getDepth(page, state): welcome = 1; every other page = 1 + depth(parent) (walks NAV_PARENT).
 * getNavButton(page, state) → { page, depth, kind: 'home'|'back', label, target }
 *   Rule (by depth only): depth 2 (parent is welcome) → house; depth ≥ 3 → back chevron.
 *   Target is always the parent (navigate up one level). label is for tests/docs (icon-only UI).
 * install(G): G.navigateUp() — every corner home/back tap routes here and uses the same target.
 *
 * Adding a page = one line in NAV_PARENT (+ one line in LEAVE if it needs custom leave logic).
 */

var PAGE_LABEL = { welcome: '首页', chapters: '章节', levels: '选关', play: '关卡', collection: '图鉴' };

function playParent(state) {
  if (state && state.mode === 'daily') return 'welcome';
  return (state && state.playReturn === 'levels') ? 'levels' : 'welcome';
}

var NAV_PARENT = {
  chapters: 'welcome',
  levels: 'chapters',
  collection: function (state) {
    return (state && state.collectionReturn === 'play' && state.level && state.mode !== 'daily') ? 'play' : 'welcome';
  },
  settings: 'welcome',
  dailyintro: 'welcome',
  play: playParent,
  win: playParent
};

function parentOf(page, state) {
  var p = NAV_PARENT[page];
  if (typeof p === 'function') return p(state || {});
  return p || 'welcome';
}

/** welcome = 1; page = 1 + depth(parent). Guarded against accidental cycles in the table. */
function getDepth(page, state) {
  var d = 1, cur = page, guard = 0;
  while (cur !== 'welcome' && guard++ < 16) {
    cur = parentOf(cur, state);
    d++;
  }
  return d;
}

function getNavButton(page, state) {
  var target = parentOf(page, state);
  var depth = getDepth(page, state);
  var home = depth <= 2;
  return {
    page: page,
    depth: depth,
    kind: home ? 'home' : 'back',
    label: home ? null : (PAGE_LABEL[target] || ''),
    target: target
  };
}

function install(G) {
  var state = G.state;
  // How to leave a page toward `target`. Scenes keep their own save / transition details.
  var LEAVE = {
    play: function (t) { G.leavePlay(t); },
    win: function (t) { G.leavePlay(t); },
    levels: function () { G.leaveLevels(); },
    chapters: function () { G.leaveChapters(); },
    collection: function () { G.leaveCollection(); },
    settings: function () { G.closeModal(); },
    dailyintro: function () { G.leaveDailyIntro(false); }
  };

  /** Current nav page: a modal listed in NAV_PARENT wins over the screen underneath. */
  function currentPage() {
    if (state.modal && NAV_PARENT[state.modal]) return state.modal;
    return state.screen;
  }

  function navigateUp() {
    var page = currentPage();
    var nav = getNavButton(page, state);
    var leave = LEAVE[page];
    if (leave) leave(nav.target);
    else G.showWelcome();
  }

  G.navButtonFor = function (page) { return getNavButton(page, state); };
  G.navigateUp = navigateUp;
}

module.exports = install;
module.exports.install = install;
module.exports.NAV_PARENT = NAV_PARENT;
module.exports.PAGE_LABEL = PAGE_LABEL;
module.exports.getNavButton = getNavButton;
module.exports.parentOf = parentOf;
module.exports.getDepth = getDepth;
