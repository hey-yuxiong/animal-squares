/**
 * 统一游戏模式判断辅助模块 (Game Mode Helper)
 * 职责：
 * 明确区分经典模式、异形模式、今日挑战模式，消除多处启发式条件误判 (如 state.polyIndex != null)
 */

function isPolyMode(state) {
  if (!state) return false;
  return !!(
    state.mode === 'poly' ||
    state.screen === 'poly' ||
    state.screen === 'polyplay' ||
    (state.level && state.level.rule === 'poly')
  );
}

function isClassicMode(state) {
  if (!state) return false;
  if (isPolyMode(state)) return false;
  return state.mode === 'main' || state.mode === 'classic' || (state.level && (!state.level.rule || state.level.rule === 'classic'));
}

function isDailyMode(state) {
  if (!state) return false;
  return state.mode === 'daily';
}

function isPolyWin(state) {
  if (!state) return false;
  return isPolyMode(state) && (state.screen === 'polywin' || state.modal === 'polywin');
}

module.exports = {
  isPolyMode: isPolyMode,
  isClassicMode: isClassicMode,
  isDailyMode: isDailyMode,
  isPolyWin: isPolyWin
};
