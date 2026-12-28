'use strict';
const ROLES=[
  {name:'公爵',en:'DUKE',color:'#edbd60',skill:'征税 +3',block:'阻止外援'},
  {name:'刺客',en:'ASSASSIN',color:'#ff674d',skill:'花 3 金刺杀',block:'迫使目标失去影响力'},
  {name:'队长',en:'CAPTAIN',color:'#66aef1',skill:'窃取至多 2 金',block:'阻止窃取'},
  {name:'大使',en:'AMBASSADOR',color:'#58ceae',skill:'抽 2 张再还 2 张',block:'阻止窃取'},
  {name:'伯爵夫人',en:'CONTESSA',color:'#d593f4',skill:'防御角色',block:'阻止刺杀'}
];
const MOVES={
  income:{name:'收入',detail:'从国库拿 1 金',amount:'+1',icon:'coin'},
  aid:{name:'外援',detail:'公爵可阻止',amount:'+2',icon:'aid',blocks:[0]},
  coup:{name:'政变',detail:'必定移除 1 点影响力',amount:'−7',cost:7,target:true,icon:'coup'},
  tax:{name:'征税',detail:'从国库拿 3 金',amount:'+3',role:0},
  kill:{name:'刺杀',detail:'伯爵夫人可阻止',amount:'−3',role:1,cost:3,target:true,blocks:[4]},
  steal:{name:'窃取',detail:'队长或大使可阻止',amount:'≤2',role:2,target:true,blocks:[2,3]},
  swap:{name:'换牌',detail:'从宫廷抽 2 张再还 2 张',amount:'⇄',role:3}
};
if(typeof module!=='undefined')module.exports={ROLES,MOVES};
