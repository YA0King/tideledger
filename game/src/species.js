// The lake's twelve residents. Rarity drives weight, value, fight and the
// depth band each species prefers; dusk and better bait shift the odds.
export const SPECIES = [
  { id:'minnow',  name:'Ember Minnow',   rarity:'Common',   weight:30, value:8,   size:[9,16],   depth:[0.08,0.35], fight:0.35, body:'#e8a24b', belly:'#f7ddae', fin:'#c46a2d', pattern:'stripe' },
  { id:'perch',   name:'Glass Perch',    rarity:'Common',   weight:26, value:12,  size:[14,24],  depth:[0.15,0.45], fight:0.45, body:'#7fb6a4', belly:'#dcefe4', fin:'#4c8577', pattern:'bars' },
  { id:'dace',    name:'Pale Dace',      rarity:'Common',   weight:22, value:14,  size:[15,26],  depth:[0.10,0.40], fight:0.5,  body:'#b9c4c9', belly:'#eef3f4', fin:'#7e939c', pattern:'stripe' },
  { id:'carp',    name:'Moss Carp',      rarity:'Common',   weight:18, value:20,  size:[24,42],  depth:[0.45,0.85], fight:0.7,  body:'#6d8a4f', belly:'#cfd9a8', fin:'#47632f', pattern:'scales' },
  { id:'trout',   name:'Cinder Trout',   rarity:'Uncommon', weight:13, value:32,  size:[22,38],  depth:[0.20,0.55], fight:0.85, body:'#c96f4a', belly:'#f2d7b8', fin:'#8f4426', pattern:'spots' },
  { id:'bream',   name:'Moon Bream',     rarity:'Uncommon', weight:11, value:38,  size:[20,34],  depth:[0.35,0.70], fight:0.8,  body:'#a8b8d8', belly:'#e8eefb', fin:'#6d84b4', pattern:'scales' },
  { id:'pike',    name:'Reed Pike',      rarity:'Uncommon', weight:9,  value:52,  size:[38,64],  depth:[0.25,0.60], fight:1.05, body:'#4f7d5a', belly:'#d9e6c2', fin:'#2f5438', pattern:'spots', long:true },
  { id:'koi',     name:'Lantern Koi',    rarity:'Rare',     weight:6,  value:85,  size:[28,48],  depth:[0.15,0.45], fight:1.0,  body:'#f2f0e6', belly:'#ffffff', fin:'#e4572e', pattern:'patches' },
  { id:'catfish', name:'Silt Catfish',   rarity:'Rare',     weight:5,  value:95,  size:[42,72],  depth:[0.65,0.95], fight:1.25, body:'#5b5f7a', belly:'#b9bdd1', fin:'#3a3e57', pattern:'plain', whiskers:true },
  { id:'eel',     name:'Violet Eel',     rarity:'Rare',     weight:4,  value:120, size:[48,84],  depth:[0.55,0.92], fight:1.35, body:'#7a5fa8', belly:'#cdbce8', fin:'#543d80', pattern:'stripe', long:true },
  { id:'sturgeon',name:'Old Sturgeon',   rarity:'Epic',     weight:2.2,value:190, size:[70,118], depth:[0.60,0.95], fight:1.6,  body:'#6b7c8c', belly:'#c9d4dc', fin:'#43566a', pattern:'plates', long:true },
  { id:'king',    name:'Aurora Kingfish',rarity:'Legendary',weight:1,  value:320, size:[55,92],  depth:[0.30,0.70], fight:1.85, body:'#2ea8a0', belly:'#ffe9a8', fin:'#e4572e', pattern:'aurora' },
];

export const RARITY_COLOR = {
  Common: '#b9c4c9', Uncommon: '#7fd08c', Rare: '#5fb6e8',
  Epic: '#c792ea', Legendary: '#ffc857',
};

// Shop: four upgrade tracks, three steps each. Effects are read by game.js.
export const UPGRADES = [
  { id:'rod',     name:'Willow Rod',    icon:'rod',     costs:[60,140,280], blurb:'Farther casts, faster reeling' },
  { id:'line',    name:'Braided Line',  icon:'line',    costs:[50,120,240], blurb:'Holds far more tension' },
  { id:'bait',    name:'Glow Bait',     icon:'bait',    costs:[55,130,260], blurb:'Quicker bites, rarer fish' },
  { id:'lantern', name:'Dock Lantern',  icon:'lantern', costs:[45,110,220], blurb:'Dusk fish pay a bonus' },
];
