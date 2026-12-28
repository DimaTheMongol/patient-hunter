'use strict';
// One source row is one unit. Review is read-only until the ordinary journal
// transaction creates all selected units together.
const UnitImport=(()=>{
  const node=typeof module!=='undefined'&&module.exports;
  const core=node?require('./core'):Desk;
  const ranges=node?require('./ranges'):Ranges;
  const kits=node?require('./products'):Products;
  const columns={
    product:'Product',quantity:'Quantity',lore:'Lore name',game:'Game',faction:'Faction',army:'Army',
    tribe:'Tribe',tags:'Tags',base:'Base size',stage:'Starting milestone',character:'Character type'
  };
  const keys=Object.keys(columns);
  const names=new Map(Object.entries(columns).map(([k,v])=>[ranges.key(v),k]));
  for(const [k,terms] of Object.entries({
    product:['name','product name','unit','unit name','kit'],quantity:['models','qty','count','size','model count'],
    lore:['lore','in-game name','nickname'],tribe:['clan','sept'],base:['base','base size mm'],
    stage:['stage','starting stage','milestone','status'],character:['character','role type']
  }))for(const t of terms)names.set(ranges.key(t),k);
  const example=[Object.values(columns).join(','),
    'Goblin Wolf Riders,10,The Spears,The Old World,Ravening Hordes,Orc & Goblin Tribes,,Cavalry|Goblins|Wolves,25x50 mm rectangle,Primed,',
    'Goblin Wolf Riders,5,The Scouts,The Old World,Ravening Hordes,Orc & Goblin Tribes,,Cavalry|Goblins|Wolves,25x50 mm rectangle,Assembled,',
    'Warboss,1,"Gor, the Bold",40K,Xenos,Orks,Goffs,Character|Infantry,40 mm round,Painted,Warlord'
  ].join('\r\n');
  function parse(text){
    if(text.length>1000000)throw Error('Use a file under 1 MB and import in smaller batches.');
    const src=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimStart();
    const first=src.split('\n',1)[0].replace(/"(?:[^"]|"")*"/g,'');
    const sep=first.includes('\t')?'\t':first.split(';').length>first.split(',').length?';':',';
    const rows=[];
    let record=[],cell='',quoted=false,closed=false;
    for(let i=0;i<=src.length;i++){
      const ch=src[i]??'\n';
      if(quoted){
        if(ch!=='"')cell+=ch;
        else if(src[i+1]==='"'){cell+='"';i++}
        else{quoted=false;closed=true}
      }else if(ch===sep||ch==='\n'){
        record.push(cell.trim());cell='';closed=false;
        if(record.length>64)throw Error('Too many columns. Check the separator and quote fields containing commas.');
        if(ch==='\n'){
          if(record.some(Boolean))rows.push(record);
          if(rows.length>501)throw Error('Import up to 500 units per batch.');
          record=[];
        }
      }else if(closed){
        if(ch.trim())throw Error('Unexpected text after a closing quote. Check row '+(rows.length+1)+'.');
      }else if(ch==='"'&&!cell.trim()){quoted=true;cell=''}
      else cell+=ch;
    }
    if(quoted)throw Error('A quoted field needs a closing quote.');
    let order=keys;
    const header=(rows[0]||[]).map(v=>names.get(ranges.key(v)));
    if(header.includes('product')||header.includes('quantity')&&header.filter(Boolean).length>1){
      if(!header.includes('product')||!header.includes('quantity'))throw Error('Include Product and Quantity columns.');
      if(header.includes(undefined))throw Error('Unknown column “'+rows[0][header.indexOf(undefined)]+'”. Check the example headings.');
      if(new Set(header).size!==header.length)throw Error('Each column heading must appear only once.');
      order=header;rows.shift();
    }
    if(!rows.length||rows.length>500)throw Error('Include 1 to 500 unit rows with a product and quantity.');
    return rows.map((cells,i)=>{
      if(cells.length>order.length)throw Error('Extra columns in row '+(i+1)+'. Quote names or tags containing commas.');
      return Object.fromEntries(order.map((k,j)=>[k,cells[j]||'']));
    });
  }
  const clean=s=>String(s||'').trim().replace(/\s+/g,' ');
  const fold=s=>clean(s).toLowerCase();
  const gameNames=new Map([['warhammer40000','40K'],['warhammer40k','40K'],['40k','40K'],['oldworld','The Old World'],
    ['theoldworld','The Old World'],['warhammertheoldworld','The Old World'],['tow','The Old World'],['aos','Age of Sigmar'],['ageofsigmar','Age of Sigmar']]);
  function baseOf(text){
    const normalized=fold(text).replace(/\s|mm/g,'').replace(/x/g,'×');
    return core.bases.find(b=>b.replace(/\s|mm/g,'')===normalized)||
      core.bases.find(b=>b.startsWith(normalized+' mm ')&&b.endsWith('rectangle'))||'';
  }
  function review(db,rows){
    const seen=[...db.units];
    return rows.map((row,index)=>{
      const count=Number(row.quantity),errors=[],warnings=[];
      const name=clean(row.product),loreName=clean(row.lore);
      if(!name||name.length>100)errors.push('Use a product name up to 100 characters.');
      if(!/^\d+$/.test(row.quantity)||count<1||count>50)errors.push('Enter a quantity from 1 to 50.');
      if(loreName.length>100||[row.game,row.faction,row.army,row.tribe].some(v=>v?.length>80))errors.push('Shorten the lore name to 100 characters or group names to 80.');
      const stage=row.stage?core.stages.find(x=>ranges.key(x)===ranges.key(row.stage)):'Unpainted';
      if(!stage)errors.push('Unknown stage. Select a starting milestone.');
      const game=gameNames.get(ranges.key(row.game))||clean(row.game);
      const army=ranges.armyInfo(row.army||'',game);
      const known=ranges.exactKit(kits,name,game,army?.army||row.army);
      const info=army||(!row.army&&known?ranges.armyInfo(known.army,known.game):null);
      const use=info&&(!game||info.game===game)?info:null;
      const unit={name,game:game||use?.game||'',faction:clean(row.faction)||use?.faction||'',
        army:use?.army||clean(row.army),tribe:clean(row.tribe),tags:row.tags?core.tags(row.tags.replaceAll('|',',')):known?[...known.tags]:[]};
      if(loreName)unit.loreName=loreName;
      if(!known&&!db.units.some(u=>fold(u.name)===fold(name)))warnings.push('Custom product. Check spelling.');
      if(!unit.game||!unit.army)warnings.push('Game or army unspecified.');
      if(unit.tags.some(t=>t.length>80))errors.push('Use tags of up to 80 characters.');
      const role=clean(row.character);
      if(role&&!/^(no|false|0)$/i.test(role)){
        try{core.setCharacter(db,unit,true,/^(yes|true|1|character)$/i.test(role)?'':role,unit.game)}
        catch(e){errors.push(e.message)}
      }
      const base=row.base?baseOf(row.base):core.matchingBase(db,unit)||ranges.suggestedBase(unit)||core.layout({...unit,models:[]}).base;
      if(!base)errors.push('Unsupported base. Choose a size and shape.');
      else if(!row.base)warnings.push('Automatic base. Verify the size.');
      const similar=seen.filter(v=>fold(v.name)===fold(name)&&fold(v.game)===fold(unit.game));
      const duplicate=similar.some(v=>fold(v.loreName)===fold(loreName)&&v.models.length===count);
      if(duplicate)warnings.push('Possible duplicate. Select only to add a separate unit.');
      else if(similar.length)warnings.push('Same product as another unit.');
      if(!errors.length)seen.push({...unit,models:{length:count}});
      return {index,row,unit,stage,count,base,errors,warnings,duplicate,include:!errors.length&&!duplicate};
    });
  }
  function summary(db,records){
    const chosen=records.filter(r=>r.include),totals=new Map(),families=new Map();
    for(const u of [...db.units,...chosen.map(r=>r.unit)]){
      if(u.recipePin)continue;
      const family=core.recipeFamily(u);
      if(!families.has(family))families.set(family,[]);
      families.get(family).push(u);
    }
    let count=0;
    for(const r of chosen){
      const game=r.unit.game||'Unspecified';
      totals.set(game,(totals.get(game)||0)+r.count);
      count+=r.count;
    }
    return {chosen,count,totals,links:records.map(r=>(families.get(core.recipeFamily(r.unit))||[]).filter(u=>u!==r.unit).map(u=>u.loreName||u.name))};
  }
  function append(db,records){
    const chosen=records.filter(r=>r.include);
    if(!chosen.length||chosen.some(r=>r.errors.length))throw Error('Select at least one valid unit.');
    const units=chosen.map(({unit,count,stage,base})=>{
      const u=core.unit(unit.name,count,structuredClone(unit));
      u.formation={base,widths:core.rankWidths(count)};
      for(const m of u.models)m.stage=stage;
      return u;
    });
    if(!db.units.length)core.focus(db,units[0]);
    db.units.push(...units);
  }
  function open(){
    const button=(id,label,glyph='',style='plain')=>'<button type="button" id="'+id+'" class="'+style+'">'+(glyph?icon(glyph):'')+label+'</button>';
    const start=(text='')=>{
      show('Import units',sub('Use one row per unit. Paste two columns, Product and Quantity, or include headings from the example in any order. Separate tags with |.')+
        '<div class="links">'+button('unitExample','Example CSV','save')+'</div>'+
        field('Load CSV or TSV','<input id="unitFile" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values">')+
        field('Spreadsheet rows','<textarea id="unitRows" rows="7" spellcheck="false" placeholder="Goblin Wolf Riders,10">'+esc(text)+'</textarea>')+
        sub('Up to 500 rows and 50 models per unit. Review suggestions, duplicates and recipe links before saving.'),
        btn('close','Cancel')+button('unitPreview','Review units','next','primary'));
      const area=$('#unitRows'),preview=$('#unitPreview'),file=$('#unitFile');
      $('#unitExample').onclick=()=>{
        const link=document.createElement('a');
        link.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+example);
        link.download='patient-hunter-units.csv';link.click();
      };
      file.onchange=async()=>{
        const f=file.files[0];if(!f)return;
        preview.disabled=file.disabled=area.disabled=true;
        try{
          if(f.size>1000000)throw Error('Choose a file under 1 MB.');
          area.value=await f.text();
        }catch(e){if(area.isConnected)error(e)}
        finally{preview.disabled=file.disabled=area.disabled=false}
      };
      preview.onclick=()=>{
        try{const rows=parse(area.value);display(review(db,rows),area.value)}
        catch(e){error(e)}
      };
    };
    const display=(records,source,focus=-1)=>{
      show('Review units','<div class="context" id="unitTotals" role="status"></div>'+
        sub('Only checked rows will be added. A recipe link shares instructions while keeping model history separate. Duplicates start unchecked. Back returns to the original text.')+
        records.map(({index,unit:u,stage,count,base,errors,warnings,include})=>
          '<section class="history"><label class="checkrow"><input type="checkbox" data-unit-row="'+index+'" '+(include?'checked ':'')+(errors.length?'disabled':'')+'><span class="grow"><strong>'+
          (index+1)+' · '+esc(u.name||'Missing product')+(u.loreName?' · '+esc(u.loreName):'')+'</strong><small>'+
          esc([Number.isInteger(count)?count+' models':'',u.game,u.faction,u.army,u.tribe,...u.tags,base,stage,u.characterType||(u.character?'Character':'')].filter(Boolean).join(' · '))+
          '</small></span></label><div id="unitLink'+index+'"></div>'+errors.map(e=>'<strong class="potWarning">'+esc(e)+'</strong>').join('')+
          warnings.map(sub).join('')+button('editImport'+index,'Edit row','edit')+'</section>').join(''),
        button('backImport','Back','back')+button('confirmUnits','Confirm import','check','primary'));
      const save=$('#confirmUnits');
      const update=()=>{
        const {chosen,count,totals,links}=summary(db,records);
        $('#unitTotals').textContent=chosen.length+' of '+records.length+' units selected · '+count+' models'+
          (totals.size?' · '+[...totals].map(([g,n])=>g+' ('+n+')').join(' · '):'');
        save.disabled=!chosen.length;
        for(const [i,peers] of links.entries())$('#unitLink'+i).textContent=peers.length?'Shared recipe · '+peers.slice(0,2).join(', ')+(peers.length>2?' +'+(peers.length-2):''):'';
      };
      for(const record of records){
        const i=record.index;
        $('[data-unit-row="'+i+'"]').onchange=e=>{record.include=e.target.checked;update()};
        $('#editImport'+i).onclick=()=>{
          const values={...record.row,stage:record.stage||'',base:record.base||''};
          show('Edit row '+(i+1),keys.map(key=>{
            const id='import_'+key;
            if(key==='stage'||key==='base')return field(columns[key],'<select id="'+id+'"><option value="">Choose…</option>'+
              opts(key==='stage'?core.stages:core.bases,values[key])+'</select>');
            return field(columns[key],input(id,values[key],'',key==='tags'?1000:Math.max(100,values[key]?.length||0)));
          }).join(''),button('cancelRow','Cancel')+button('applyRow','Review changes','check','primary'));
          $('#cancelRow').onclick=()=>display(records,source,i);
          $('#applyRow').onclick=()=>{
            const row=Object.fromEntries(keys.map(k=>[k,val('import_'+k)]));
            if(!row.base||!row.stage)return error(Error('Choose a base and a starting milestone.'));
            const next=review(db,records.map((r,j)=>i===j?row:r.row));
            if(next[i].errors.length)return error(Error(next[i].errors.join(' ')));
            for(const r of next)if(r.index!==i&&r.duplicate===records[r.index].duplicate)r.include=records[r.index].include;
            display(next,source,i);
          };
        };
      }
      $('#backImport').onclick=()=>start(source);
      save.onclick=async()=>{
        if(progress||!editor||draft)return;
        const controls=Array.from(sheet.querySelectorAll('input:enabled,button:enabled'));
        for(const control of controls)control.disabled=true;
        try{await change(d=>append(d,records),'Units imported · Undo available',{tab:'units',top:true})}
        catch(e){error(e)}
        finally{for(const control of controls)control.disabled=false}
      };
      update();
      if(focus>=0)$('#editImport'+focus).focus();
    };
    start();
  }
  return {parse,review,summary,append,example,open};
})();
if(typeof module!=='undefined')module.exports=UnitImport;
