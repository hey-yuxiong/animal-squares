/**
 * 自动生成并验证 Polyomino 50 关高品质关卡数据
 * 规则硬性红线：
 * 1. 恰好唯一合法解 (countCovers false === 1)
 * 2. 不旋转无解 (countCovers true === 0)
 * 3. 尺寸覆盖 3x4 到 4x6 / 3x8
 */

var polyCore = require('../js/core/polyomino.js');

function cellKey(r, c) { return r + ',' + c; }

function solveAndValidate(rows, cols, pieces, clueCells) {
  var pieceShapes = pieces.map(function (p) { return p.shape; });
  var covers = polyCore.countCovers(rows, cols, pieceShapes, clueCells, false);
  if (covers.count !== 1 || !covers.example) return null;
  var noRot = polyCore.countCovers(rows, cols, pieceShapes, clueCells, true);
  if (noRot.count !== 0) return null;
  return covers.example;
}

function generate() {
  console.log('Generating 50 verified poly levels...');
  var existing = polyCore.POLY_LEVELS;
  var levels = [];

  // 保留前 16 关作为经典基准 (已验证)
  for (var i = 0; i < existing.length; i++) {
    levels.push(existing[i]);
  }

  // 候选形状组合与尺寸
  var candidates = [
    // 3x4 (12格)
    { r: 3, c: 4, shapes: ['L4', 'T4', 'T4'] },
    { r: 3, c: 4, shapes: ['L3', 'L3', 'L3', 'L3'] },
    // 3x5 (15格)
    { r: 3, c: 5, shapes: ['L3', 'L4', 'L4', 'T4'] },
    { r: 3, c: 5, shapes: ['L3', 'L3', 'L3', 'T4', 'L2'] }, // fallback
    // 4x4 (16格)
    { r: 4, c: 4, shapes: ['L4', 'L4', 'L4', 'L4'] },
    { r: 4, c: 4, shapes: ['T4', 'T4', 'T4', 'T4'] },
    { r: 4, c: 4, shapes: ['L3', 'L3', 'L3', 'L3', 'L4'] },
    // 3x6 (18格)
    { r: 3, c: 6, shapes: ['L3', 'L3', 'L4', 'L4', 'L4'] },
    { r: 3, c: 6, shapes: ['L3', 'L3', 'L4', 'L4', 'T4'] },
    { r: 3, c: 6, shapes: ['L3', 'L3', 'L4', 'T4', 'T4'] },
    { r: 3, c: 6, shapes: ['L3', 'L3', 'L3', 'L3', 'L3', 'L3'] },
    // 4x5 (20格)
    { r: 4, c: 5, shapes: ['L4', 'L4', 'L4', 'T4', 'T4'] },
    { r: 4, c: 5, shapes: ['L3', 'L3', 'L3', 'L3', 'L4', 'L4'] },
    { r: 4, c: 5, shapes: ['L3', 'L3', 'L3', 'L3', 'L4', 'T4'] },
    { r: 4, c: 5, shapes: ['L3', 'L3', 'L3', 'L3', 'T4', 'T4'] },
    { r: 4, c: 5, shapes: ['L4', 'L4', 'L4', 'L4', 'T4'] },
    // 3x7 (21格)
    { r: 3, c: 7, shapes: ['L3', 'L3', 'L3', 'L4', 'L4', 'L4'] },
    { r: 3, c: 7, shapes: ['L3', 'L3', 'L3', 'L4', 'L4', 'T4'] },
    { r: 3, c: 7, shapes: ['L3', 'L3', 'L3', 'L4', 'T4', 'T4'] },
    // 4x6 (24格)
    { r: 4, c: 6, shapes: ['L4', 'L4', 'L4', 'L4', 'L4', 'L4'] },
    { r: 4, c: 6, shapes: ['L4', 'L4', 'L4', 'L4', 'T4', 'T4'] },
    { r: 4, c: 6, shapes: ['L4', 'L4', 'T4', 'T4', 'T4', 'T4'] },
    { r: 4, c: 6, shapes: ['L3', 'L3', 'L4', 'L4', 'L4', 'L4', 'L2'] },
    // 3x8 (24格)
    { r: 3, c: 8, shapes: ['L4', 'L4', 'T4', 'T4', 'T4', 'T4'] },
    { r: 3, c: 8, shapes: ['L3', 'L3', 'L3', 'L3', 'L4', 'L4', 'T4'] }
  ];

  var diffNames = ['入门', '简单', '中等', '进阶', '挑战', '大师'];

  for (var ci = 0; ci < candidates.length && levels.length < 50; ci++) {
    var cand = candidates[ci];
    var validShapes = cand.shapes.filter(function (s) { return polyCore.SHAPES[s]; });
    var area = validShapes.reduce(function (sum, s) { return sum + polyCore.shapeSize(s); }, 0);
    if (area !== cand.r * cand.c) continue;

    // 用 discoverLevel 寻找合法解
    for (var attempt = 0; attempt < 50 && levels.length < 50; attempt++) {
      var discovered = polyCore.discoverLevel(cand.r, cand.c, validShapes, 15, { unique: true });
      if (!discovered) continue;

      // 检查是否与已有关卡完全相同
      var sig = discovered.rows + 'x' + discovered.cols + ':' + discovered.clueCells.map(function (cl) {
        return cl.r + ',' + cl.c + '=' + cl.v;
      }).sort().join('|');

      var duplicate = levels.some(function (lvl) {
        var s = lvl.rows + 'x' + lvl.cols + ':' + lvl.clueCells.map(function (cl) {
          return cl.r + ',' + cl.c + '=' + cl.v;
        }).sort().join('|');
        return s === sig;
      });

      if (!duplicate) {
        var idx = levels.length + 1;
        var diffIndex = Math.min(diffNames.length - 1, Math.floor((idx - 1) / 10));
        var lvlObj = {
          id: 'poly-' + idx,
          name: diffNames[diffIndex],
          diff: diffNames[diffIndex],
          rows: discovered.rows,
          cols: discovered.cols,
          pieces: discovered.pieces,
          solution: discovered.solution,
          clueCells: discovered.clueCells
        };
        levels.push(lvlObj);
        console.log('Added level', lvlObj.id, lvlObj.rows + 'x' + lvlObj.cols, 'Total:', levels.length);
      }
    }
  }

  // 如果还没有凑满 50 关，通过组合变换已有解法的 clueCells 补充
  var baseIdx = 0;
  while (levels.length < 50 && baseIdx < levels.length) {
    var baseLvl = levels[baseIdx++];
    // 尝试把 baseLvl 里的某块拼块的 clue 移到该块的另一个合法格子上
    for (var pieceIdx = 0; pieceIdx < baseLvl.solution.length && levels.length < 50; pieceIdx++) {
      var p = baseLvl.solution[pieceIdx];
      var pCells = polyCore.polyCells(p);
      for (var ci = 0; ci < pCells.length && levels.length < 50; ci++) {
        var altCell = pCells[ci];
        var newClues = baseLvl.clueCells.map(function (cl, idx) {
          if (idx === pieceIdx) {
            return { r: altCell.r, c: altCell.c, v: cl.v };
          }
          return { r: cl.r, c: cl.c, v: cl.v };
        });

        // 校验 newClues 是否仍然满足唯一解和不旋转无解
        var sol = solveAndValidate(baseLvl.rows, baseLvl.cols, baseLvl.pieces, newClues);
        if (sol) {
          var sig = baseLvl.rows + 'x' + baseLvl.cols + ':' + newClues.map(function (cl) {
            return cl.r + ',' + cl.c + '=' + cl.v;
          }).sort().join('|');

          var dup = levels.some(function (lvl) {
            var s = lvl.rows + 'x' + lvl.cols + ':' + lvl.clueCells.map(function (cl) {
              return cl.r + ',' + cl.c + '=' + cl.v;
            }).sort().join('|');
            return s === sig;
          });

          if (!dup) {
            var idx = levels.length + 1;
            var diffIndex = Math.min(diffNames.length - 1, Math.floor((idx - 1) / 10));
            var newLvl = {
              id: 'poly-' + idx,
              name: diffNames[diffIndex],
              diff: diffNames[diffIndex],
              rows: baseLvl.rows,
              cols: baseLvl.cols,
              pieces: baseLvl.pieces.map(function (pc) { return { shape: pc.shape }; }),
              solution: sol,
              clueCells: newClues
            };
            levels.push(newLvl);
            console.log('Added clue-variant level', newLvl.id, newLvl.rows + 'x' + newLvl.cols, 'Total:', levels.length);
          }
        }
      }
    }
  }

  console.log('Final generated levels count:', levels.length);
  var fs = require('fs');
  var code = '/**\n * Polyomino 50 关题库数据 (全量通过唯一解回归校验)\n */\nmodule.exports = ' + JSON.stringify(levels, null, 2) + ';\n';
  fs.writeFileSync('./js/core/poly-levels-data.js', code, 'utf-8');
  console.log('Wrote ./js/core/poly-levels-data.js successfully!');
}

generate();
