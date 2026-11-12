var L=require('../js/core/index.js');
function check(lv){ // validity: solution covers board, each rect has exactly one clue equal area
  return L.isSolved(lv, lv.solution);
}
var rows=[],bad=0,prevArea=0,shrink=0;
for(var i=0;i<=80;i++){
  var t0=Date.now(); var lv=L.makePuzzleForIndex(i); var dt=Date.now()-t0;
  var cfg=L.difficultyForIndex(i);
  var m=L.analyzeClues(lv.rows,lv.cols,lv.clues);
  if(!check(lv)) bad++;
  var a=lv.rows*lv.cols; if(a<prevArea) shrink++; prevArea=a;
  var n=lv.solution.length, small=lv.solution.filter(function(r){return r.h*r.w<=2}).length;
  var strips=lv.solution.filter(function(r){return (r.h==1||r.w==1)&&r.h*r.w>=4}).length;
  console.log([i+1, lv.cols+'x'+lv.rows, cfg.d.toFixed(2), lv.diff, n, (a/n).toFixed(1), (100*small/n).toFixed(0)+'%', strips, (100*m.forced).toFixed(0)+'%', m.rounds, m.logic?'L':'B', m.unique?'U':'multi', dt+'ms'].join('\t'));
}
console.log('invalid',bad,'shrink',shrink);
// random sampling
var N=300,bad2=0,nonU=0,tmax=0,tsum=0,sm=0,pc=0,byTier={};
for(var k=0;k<N;k++){var idx=Math.floor(Math.random()*120);var t0=Date.now();var lv=L.generateLevel(idx);var dt=Date.now()-t0;tsum+=dt;if(dt>tmax)tmax=dt;
 if(!check(lv))bad2++; var m=L.analyzeClues(lv.rows,lv.cols,lv.clues); if(!m.unique)nonU++;
 sm+=lv.solution.filter(function(r){return r.h*r.w<=2}).length; pc+=lv.solution.length;}
console.log('random300 invalid',bad2,'nonUnique',nonU,'small share',(100*sm/pc).toFixed(1)+'%','avg ms',(tsum/N).toFixed(1),'max ms',tmax);
