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
  function unitCode(db,code,products){
    const old=db.units.findLast(u=>u.barcode===code);
    if(old)return {name:old.name,game:old.game||'',army:old.army||'',faction:old.faction||'',tribe:old.tribe||'',tags:[...(old.tags||[])]};
    return products.kits[code]?fromKit(products.kits[code]):null;
  }
  function suggest(db,name,products){
    const q=key(name);
    if(q.length<2)return [];
    const known=[...db.units].reverse().map(({name,game,army,faction,tribe,tags})=>({name,game,army,faction,tribe,tags}));
    const pool=known.concat(Object.values(products.kits).map(fromKit));
    const variants={nob:'Nobz',orknob:'Nobz',orknobz:'Nobz',orkboyz:'Boyz',wolfriders:'Goblin Wolf Riders',firewarrior:'Fire Warriors',taucommander:'T’au Commander'};
    const seen=new Set();
    return pool.filter(x=>{
      const k=key(x.name),id=k+'|'+key(x.game)+'|'+key(x.army)+'|'+key(x.tribe);
      if(seen.has(id))return false;
      seen.add(id);
      return k.includes(q)||key(x.army+x.name).includes(q)||x.name===variants[q]||near(x.name,name);
    }).sort((a,b)=>Number(key(b.name)===q)-Number(key(a.name)===q)).slice(0,4);
  }
  return {games,armies,tribes,tags,key,unique,match,near,armyInfo,suggest,unitCode,savedFor,rememberChoice};
})();
if(typeof module!=='undefined')module.exports=Ranges;
