/**
 * Storage keys (unchanged; existing saves keep working).
 * (Split out of the former js/main.js; code unchanged.)
 */

var MASCOT_KEY = 'animal_squares_mascot_v1';
// 选伙伴 { v: 1, animal } — missing → the home mascot above is the companion
var COMPANION_KEY = 'animal_squares_companion_v1';
var BOARD_KEY = 'animal_squares_board_v1';
var BOARD_HISTORY_CAP = 40;
// 每日挑战: own record + own in-progress board (never touches main-line BOARD_KEY / wallet progress)
var DAILY_KEY = 'animal_squares_daily_v1';
var DAILY_BOARD_KEY = 'animal_squares_daily_board_v1';
// 动物图鉴 { v, order, announced, viewed } and last scene toast shown { seen }
var COLLECTION_KEY = 'animal_squares_collection_v1';
var FOOTPRINT_KEY = 'animal_squares_footprints_v1'; // 伙伴足迹 + 闪光版
var SCENE_KEY = 'animal_squares_scene_v1';
// 提示补给 { v: 1, day: 'YYYYMMDD', free: n } — 每日免费领取次数（js/core/topup.js）
var HINT_TOPUP_KEY = 'animal_squares_hint_topup_v1';
// 服务器时间锚点 { offsetMs, lastSyncedServerMs, lastSyncedLocalMs, lastClaimServerDay, provisional }
var SERVER_TIME_KEY = 'animal_squares_server_time_v1';

module.exports = {
  MASCOT_KEY: MASCOT_KEY,
  COMPANION_KEY: COMPANION_KEY,
  BOARD_KEY: BOARD_KEY,
  BOARD_HISTORY_CAP: BOARD_HISTORY_CAP,
  DAILY_KEY: DAILY_KEY,
  DAILY_BOARD_KEY: DAILY_BOARD_KEY,
  COLLECTION_KEY: COLLECTION_KEY,
  FOOTPRINT_KEY: FOOTPRINT_KEY,
  SCENE_KEY: SCENE_KEY,
  HINT_TOPUP_KEY: HINT_TOPUP_KEY,
  SERVER_TIME_KEY: SERVER_TIME_KEY
};
