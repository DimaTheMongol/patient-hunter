'use strict';
const Ranges=(()=>{
  const games=['40K','The Old World','Age of Sigmar'];
  const armies=[];
  function group(game,faction,list){
    for(const army of list.split('|'))armies.push({game:games[game],faction,army});
  }
  group(0,'Xenos','Orks|T’au Empire|Aeldari|Drukhari|Genestealer Cults|Leagues of Votann|Necrons|Tyranids');
  group(0,'Imperium','Space Marines|Black Templars|Blood Angels|Dark Angels|Deathwatch|Grey Knights|Space Wolves|Adepta Sororitas|Adeptus Custodes|Adeptus Mechanicus|Astra Militarum|Imperial Agents|Imperial Knights');
  group(0,'Chaos','Chaos Space Marines|Chaos Daemons|Chaos Knights|Death Guard|Emperor’s Children|Thousand Sons|World Eaters');
  group(1,'Ravening Hordes','Orc & Goblin Tribes|Beastmen Brayherds|Tomb Kings of Khemri|Warriors of Chaos');
  group(1,'Forces of Fantasy','Kingdom of Bretonnia|Dwarfen Mountain Holds|Empire of Man|High Elf Realms|Wood Elf Realms');
  group(1,'Grand Cathay','Grand Cathay');
  group(1,'Legacy','Chaos Dwarfs|Daemons of Chaos|Dark Elves|Lizardmen|Ogre Kingdoms|Skaven|Vampire Counts');
  group(2,'Order','Cities of Sigmar|Daughters of Khaine|Fyreslayers|Idoneth Deepkin|Kharadron Overlords|Lumineth Realm-lords|Seraphon|Stormcast Eternals|Sylvaneth');
  group(2,'Chaos','Blades of Khorne|Disciples of Tzeentch|Hedonites of Slaanesh|Helsmiths of Hashut|Maggotkin of Nurgle|Skaven|Slaves to Darkness');
  group(2,'Death','Flesh-eater Courts|Nighthaunt|Ossiarch Bonereapers|Soulblight Gravelords');
  group(2,'Destruction','Gloomspite Gitz|Ironjawz|Kruleboyz|Ogor Mawtribes|Sons of Behemat');
  const tribes=new Map([
    ['Orks',['Clan','Goffs','Bad Moons','Evil Sunz','Deathskulls','Blood Axes','Snakebites','Freebooterz']],
    ['T’au Empire',['Sept','Sa’cea','T’au','Vior’la','Bork’an','Dal’yth','Farsight Enclaves']],
    ['Space Marines',['Chapter','Ultramarines','Salamanders','Imperial Fists','Raven Guard','Iron Hands','White Scars','Crimson Fists']],
    ['Chaos Space Marines',['Legion','Black Legion','Iron Warriors','Night Lords','Alpha Legion','Word Bearers','Red Corsairs']],
    ['Astra Militarum',['Regiment','Cadian Shock Troops','Death Korps of Krieg','Catachan Jungle Fighters','Armageddon Steel Legion']],
    ['Orc & Goblin Tribes',['Tribe','Night Goblins','Forest Goblins','Common Goblins','Black Orcs','Savage Orcs']],
    ['Tyranids',['Hive fleet','Leviathan','Behemoth','Kraken','Jormungandr','Kronos','Gorgon']],
    ['Aeldari',['Craftworld','Ulthwé','Alaitoc','Biel-Tan','Saim-Hann','Iyanden']],
    ['Necrons',['Dynasty','Sautekh','Mephrit','Novokh','Szarekhan','Nephrekh']],
    ['Skaven',['Clan','Skryre','Eshin','Pestilens','Moulder','Verminus']]
  ]);
  const tags=['Infantry','Character','Cavalry','Vehicle','Mounted','Monster','Artillery','Wizard','Hero','Leader','Battleline','Beasts','Walker','Transport','Battlesuit','Terrain','Command group','Standard bearer','Musician','Champion','Kill Team','Combat Patrol'];
  function key(s){
    return String(s||'').normalize('NFKD').toLowerCase().replace(/&/g,'and').replace(/[\p{M}\p{P}\p{Z}\s]/gu,'');
  }
  function unique(values){
    const seen=new Set();
    return values.filter(x=>{const k=key(x);if(!k||seen.has(k))return false;seen.add(k);return true});
  }
  // Only a tribe (clan, sept, etc.) belongs to a specific army.
  function savedFor(db,kind,{game='',army=''}={}){
    return (db.savedChoices||[]).filter(item=>item.kind===kind&&
      (!game||!item.game||key(game)===key(item.game))&&
      (kind!=='tribe'||key(army)===key(item.army)));
  }
  function rememberChoice(db,kind,text,scope={}){
    const name=text.trim().replace(/\s+/g,' ');
    if(!key(name)||name.length>80||kind==='tags'&&/[,;]/.test(name))throw Error('Enter one name, up to 80 characters.');
    const game=['faction','army','tribe'].includes(kind)?scope.game||'':'';
    const army=kind==='tribe'?scope.army||'':'';
    const faction=kind==='army'?scope.faction||'':'';
    const found=savedFor(db,kind,{game,army}).find(a=>key(a.name)===key(name));
    if(found)return found;
    const item={kind,name,game,army,faction};
    (db.savedChoices??=[]).unshift(item);
    return item;
  }
  const aliases=new Map(Object.entries({
    tau:'T’au Empire',orks40k:'Orks',imperialguard:'Astra Militarum',guard:'Astra Militarum',eldar:'Aeldari',darkeldar:'Drukhari',
    admech:'Adeptus Mechanicus',sistersofbattle:'Adepta Sororitas',adeptusastartes:'Space Marines',csm:'Chaos Space Marines',
    orcsandgoblins:'Orc & Goblin Tribes',orcs:'Orc & Goblin Tribes',orcsandgoblintribes:'Orc & Goblin Tribes',
    goblins:'Orc & Goblin Tribes',bretonnia:'Kingdom of Bretonnia',dwarfs:'Dwarfen Mountain Holds'
  }));
  function match(s,term){
    const q=key(term);
    return key(s).includes(q)||aliases.get(q)===s;
  }
  function near(a,b){
    a=key(a);b=key(b);
    if(a.length<4||Math.abs(a.length-b.length)>2)return false;
    let row=Array.from({length:b.length+1},(_,j)=>j);
    for(let i=1;i<=a.length;i++){
      const prev=row;row=[i];
      for(let j=1;j<=b.length;j++)row.push(Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]!==b[j-1]?1:0)));
    }
    return row[b.length]<=(a.length>6?2:1);
  }
  function armyInfo(name,game=''){
    const all=armies.filter(a=>key(a.army)===key(name)||aliases.get(key(name))===a.army);
    return all.find(a=>a.game===game)||all[0];
  }
  function fromKit([name,army,tags]){return {name,...armyInfo(army),tags:[...tags]}}
  // Suggestions only. Never turn a roster entry into an invented retail code.
  const node=typeof module!=='undefined'&&module.exports;
  const oldWorld=node?require('./kits-old-world'):OldWorldKits;
  const references=oldWorld.map(([name,army,character])=>({
    name,...armyInfo(army,'The Old World'),tags:character?['Character']:[]
  }));
  const forty=node?require('./kits40k'):Kits40K;
  const fortyBases=new Map();
  for(const item of forty){
    references.push({...armyInfo(item.army,'40K'),...item});
    if(item.base)fortyBases.set(item.army+'|'+key(item.name),item.base);
  }
  const baseSizes=new Map([
    ['goblinwolfchariots','50×100 mm rectangle'],['goblinwolfchariot','50×100 mm rectangle'],
    ['goblinwolfriders','25×50 mm rectangle'],['goblinwolfridermob','25×50 mm rectangle']
  ]);
  function suggestedBase(u){
    if(u.game==='40K')return fortyBases.get(u.army+'|'+key(u.name))||'';
    if(u.game==='The Old World'&&u.army==='Orc & Goblin Tribes')return baseSizes.get(key(u.name))||'';
    return '';
  }
  const indexes=new WeakMap();
  function index(products){
    if(!indexes.has(products)){
      const pool=[...Object.values(products.kits).map(fromKit),...references];
      indexes.set(products,pool.map(item=>({item,k:key(item.name),full:key(item.army+item.name)})));
    }
    return indexes.get(products);
  }
  function exactKit(products,name,game,army){
    const q=key(name);
    const found=index(products).filter(({k,item})=>k===q&&(!game||item.game===game)&&(!army||item.army===army));
    if(new Set(found.map(({item})=>item.game+'|'+item.army)).size!==1)return null;
    return found[0].item;
  }
  function unitCode(db,code,products){
    const old=db.units.findLast(u=>u.barcode===code);
    if(old)return {name:old.name,game:old.game||'',army:old.army||'',faction:old.faction||'',tribe:old.tribe||'',tags:[...(old.tags||[])]};
    return products.kits[code]?fromKit(products.kits[code]):null;
  }
  function suggest(db,name,products){
    const q=key(name);
    if(q.length<2)return [];
    const known=[...db.units].reverse().map(({name,game,army,faction,tribe,tags})=>({name,game,army,faction,tribe,tags}));
    const pool=known.map(item=>({item,k:key(item.name),full:key(item.army+item.name)})).concat(index(products));
    const variants={nob:'Nobz',orknob:'Nobz',orknobz:'Nobz',orkboyz:'Boyz',wolfriders:'Goblin Wolf Riders',firewarrior:'Fire Warriors',taucommander:'T’au Commander'};
    const seen=new Set();
    return pool.filter(({item:x,k,full})=>{
      if(!(k.includes(q)||full.includes(q)||x.name===variants[q]||Math.abs(k.length-q.length)<=2&&near(k,q)))return false;
      const id=k+'|'+key(x.game)+'|'+key(x.army)+'|'+key(x.tribe);
      if(seen.has(id))return false;
      seen.add(id);
      return true;
    }).sort((a,b)=>score(b)-score(a)).slice(0,6).map(({item})=>item);
    function score({k,item}){return k===q?5:item.name===variants[q]?4:k.startsWith(q)?3:k.includes(q)?2:1}
  }
  return {games,armies,tribes,tags,key,unique,match,near,armyInfo,suggest,exactKit,suggestedBase,unitCode,savedFor,rememberChoice};
})();
if(typeof module!=='undefined')module.exports=Ranges;
