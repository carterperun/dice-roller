(() => {
  const byId = id => document.getElementById(id);
  const modifiers=[byId('modifier'),byId('quickModifier')], rollButton=byId('roll');
  const types = byId('types'), sound = byId('sound');
  const gallery = byId('gallery'), samples = byId('samples'), expandColors = byId('expandColors');
  const details = byId('details'), detailsButton = byId('detailsButton');
  const pool = new Map([[20,1]]), rows = new Map(), tiles = new Map();
  const limit = 100;
  const history = byId('history');
  const key = 'dice-roller.history';
  const dice = Dice.create(byId('dice'));
  const quick=byId('quickRoll'), modes=document.querySelectorAll('#quick [data-mode]');
  let mode=null;
  let bonus = 0, rolling = false, records = [], landed;
  byId('home').hidden = location.protocol==='file:' || !location.pathname.startsWith('/dice-roller/');

  const icons = {
    4: 'M18 3 2 30l20 3 12-5L18 3l4 30',
    6: 'M18 2 33 10v16l-15 8-15-8V10Z M3 10l15 8 15-8M18 18v16',
    8: 'M18 2 3 18l15 16 15-16Z M3 18l18 5 12-5M18 2l3 21-3 11',
    10: 'M18 2 3 14v9l15 11 15-11v-9Z M3 14l15 9 15-9M3 23 18 2l15 21M18 23v11',
    12: 'M18 2 30 8l4 14-8 10H10L2 22 6 8Z M18 9 9 16l3 10h12l3-10Z M18 2v7M6 8l3 8-7 6m32 0-7-6 3-8M10 32l2-6m12 0 2 6',
    20: 'M18 2 32 10v16l-14 8-14-8V10Z M18 2v7L4 10l6 13-6 3m28-16L18 9l8 14 6-13m0 16-6-3-8 11-8-11 8-14m-8 14h16',
    100: 'M18 2 27 5l6 9-1 11-7 7-10 2-9-6-3-10L7 8Z M7 8l9 2 11-5-2 11 8-2M3 18l6-1 7-7 9 6-2 9H12L9 17M6 28l6-3 3 9m10-2-2-7 9 0'
  };
  const icon = sides => `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="${icons[sides]}"/></svg>`;
  const quantity = () => Array.from(pool.values()).reduce((n,count)=>n+count,0);
  const sign = n => n ? (n<0 ? ' − ' : ' + ') + Math.abs(n) : '';
  function current() {
    const groups=[...pool];
    return {pool:groups,bonus,mode:D20.single(groups) ? mode : null};
  }
  function notation(entry) {
    const dice=entry.mode ? `${D20.names[entry.mode]} · d20` :
      entry.pool.map(([sides,count])=>`${count}d${sides}`).join(' + ');
    return dice+sign(entry.bonus);
  }
  function setMode(value) {
    mode=value || null;
    for (const input of modes) input.checked=input.dataset.mode===mode;
  }
  quick.insertAdjacentHTML('afterbegin',icon(20));
  function rollD20() {
    roll({pool:[[20,1]],bonus,mode});
  }
  quick.addEventListener('click',rollD20);
  for (const input of modes) input.addEventListener('change',()=>{
    setMode(input.checked ? input.dataset.mode : null);
    if (D20.single([...pool])) ready();
    else updateSteps();
  });

  for (const number of Object.keys(icons)) {
    const sides = Number(number);
    const button = document.createElement('button');
    button.innerHTML = `${icon(sides)}d${sides}<span class="badge"></span>`;
    button.setAttribute('aria-label',`Add d${sides}`);
    button.title = (sides===100 ? 'Add d100 (two percentile dice)' : `Add d${sides}`) + ' · Right-click to remove one';
    button.addEventListener('click', () => setCount(sides,(pool.get(sides)||0)+1));
    button.addEventListener('contextmenu', event => {
      event.preventDefault();
      if (pool.has(sides)) setCount(sides,pool.get(sides)-1);
    });
    tiles.set(sides,button);
    types.append(button);
  }

  function validSetup(entry) {
    if (!Number.isInteger(entry?.bonus) || Math.abs(entry.bonus)>999 ||
        !Array.isArray(entry.pool) || !entry.pool.length || entry.pool.length>tiles.size) return false;
    let count=0;
    const seen=new Set();
    for (const pair of entry.pool) {
      if (!Array.isArray(pair)) return false;
      const [sides,n]=pair;
      if (!tiles.has(sides) || seen.has(sides) || !Number.isInteger(n) || n<1) return false;
      seen.add(sides);
      count+=n;
    }
    return count<=limit && (entry.mode==null ||
      (typeof entry.mode==='string' && Object.hasOwn(D20.names,entry.mode) && D20.single(entry.pool)));
  }
  function validEntry(entry) {
    if (!Array.isArray(entry?.values) || !entry.values.length || entry.values.length>limit ||
        !entry.values.every(Number.isInteger)) return false;
    if (!entry.pool) return Number.isInteger(entry.bonus);
    return validSetup(entry) && D20.physical(entry).reduce((sum,[,n])=>sum+n,0)===entry.values.length;
  }
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) records=saved.slice(0,50).filter(validEntry);
  } catch {}

  // The toolbar needs just one preview. Defer the rest until the first visit.
  const preview=expandColors.querySelector('canvas'), pending=new Map();
  let selected=DiceFinishes.defaultIndex;
  try {
    const saved=localStorage.getItem('dice-roller.color');
    selected=DiceFinishes.order.find(i=>Dice.finishes[i].name===saved) ?? selected;
  } catch {}
  function chooseColor(index,source) {
    selected=index;
    const {name,colors,tint}=Dice.finishes[index];
    const theme=document.documentElement.style;
    theme.setProperty('--accent','#'+colors[2]);
    theme.setProperty('--tint',tint);
    const ctx=preview.getContext('2d');
    ctx.clearRect(0,0,preview.width,preview.height);
    ctx.drawImage(source,0,0,preview.width,preview.height);
    expandColors.title=`Dice color: ${name}`;
    dice.setFinish(index);
  }
  function selectColor(index) {
    if (selected===index) return;
    const button=samples.children[DiceFinishes.order.indexOf(index)];
    const sample=button.querySelector('canvas');
    if (pending.has(index)) {
      dice.previews([[index,sample]]);
      pending.delete(index);
    }
    samples.querySelector('[aria-pressed=true]').setAttribute('aria-pressed',false);
    button.setAttribute('aria-pressed',true);
    chooseColor(index,sample);
    try { localStorage.setItem('dice-roller.color',Dice.finishes[index].name); } catch {}
  }
  for (const index of DiceFinishes.order) {
    const {name,tint,colors,darkInk,liquid}=Dice.finishes[index];
    const button = document.createElement('button');
    button.innerHTML = `<canvas aria-hidden="true"></canvas><span>${name}</span>
      <svg class="check" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8 2.6 2.6L12 5.3"/></svg>`;
    button.setAttribute('aria-label',name);
    button.setAttribute('aria-pressed',index===selected);
    button.style.setProperty('--tint',tint);
    button.style.setProperty('--ink','#'+colors[3]);
    const backing=darkInk ? '#'+colors[2] : liquid?.[2] ?? '#'+colors[1];
    button.style.setProperty('--backing',backing);
    const sample=button.querySelector('canvas');
    if (index===selected) {
      dice.previews([[index,sample]]);
      chooseColor(index,sample);
    } else pending.set(index,sample);
    button.addEventListener('click', () => {
      selectColor(index);
      gallery.close();
    });
    samples.append(button);
  }
  expandColors.addEventListener('click',()=>{
    if (pending.size) {
      dice.previews(pending);
      pending.clear();
    }
    gallery.showModal();
    samples.querySelector('[aria-pressed=true]').focus();
  });
  const combos=createCombos({
    current,valid:validSetup,notation,selected:()=>selected,
    play(entry,color) {
      if (rolling) return;
      selectColor(color);
      restore(entry);
      roll();
    }
  });

  function makeRow(sides) {
    const row=document.createElement('div');
    row.className='field';
    row.innerHTML=`<label for="count-${sides}">${icon(sides)}d${sides}</label>
      <div class="stepper">
        <button aria-label="Remove one d${sides}">−</button>
        <input id="count-${sides}" type="number" inputmode="numeric" min="0" aria-label="d${sides} quantity">
        <button aria-label="Add one d${sides}">+</button>
      </div>`;
    const input=row.querySelector('input');
    input.previousElementSibling.addEventListener('click',()=>setCount(sides,pool.get(sides)-1));
    input.nextElementSibling.addEventListener('click',()=>setCount(sides,pool.get(sides)+1));
    input.addEventListener('focus',()=>input.select());
    input.addEventListener('input',()=>{
      if (input.valueAsNumber>0) setCount(sides,input.valueAsNumber);
    });
    input.addEventListener('blur',()=>{
      if (pool.has(sides)) setCount(sides,input.value==='' ? pool.get(sides) : input.valueAsNumber);
    });
    rows.set(sides,row);
    byId('pool').append(row);
  }

  function setCount(sides,n) {
    if (rolling) return;
    const old=pool.get(sides)||0;
    const count=Math.max(0,Math.min(Math.trunc(n),limit-quantity()+old));
    if (count===old) {
      if (old) rows.get(sides).querySelector('input').value=old;
      return;
    }
    const restoreFocus=!count && rows.get(sides).contains(document.activeElement);
    if (count) pool.set(sides,count);
    else pool.delete(sides);
    combos.showDice();
    ready();
    if (restoreFocus) tiles.get(sides).focus({preventScroll:true});
    if (!old) byId('pool').scrollTop=byId('pool').scrollHeight;
  }

  // Slice the settled values in pool order; each percentile pair is one value.
  function groups(entry) {
    let start=0;
    return entry.pool.map(([sides,count])=>{
      const values=entry.values.slice(start,start+count);
      start+=count;
      return {sides,count,values,subtotal:values.reduce((sum,n)=>sum+n,0)};
    });
  }
  function arithmetic(entry) {
    if (entry.mode) return `${entry.values.join(' vs ')} · kept ${entry.kept}${sign(entry.bonus)}`;
    if (entry.values.length===1 && !entry.bonus) return entry.notation;
    if (entry.values.length>7) return 'Roll details';
    const expression=groups(entry).map(({values})=>{
      const faces=values.join(' + ');
      return entry.pool.length>1 && values.length>1 ? `(${faces})` : faces;
    }).join(' + ') + sign(entry.bonus);
    return expression.length<=28 ? expression : 'Roll details';
  }
  function readout(label, value, result) {
    landed=result;
    byId('status').textContent = label;
    byId('total').textContent = value;
    byId('total').classList.toggle('long',String(value).length>6);
    byId('total').classList.toggle('compact',String(value).length>15);
    byId('breakdown').textContent=result ? arithmetic(result) : '';
    detailsButton.hidden=!result;
    detailsButton.setAttribute('aria-label',result ? `Roll details: ${result.notation}` : 'Roll details');
    rollButton.querySelector('span').textContent = rolling ? 'Rolling…' :
      result && result.notation===notation(current()) ? 'Roll again' : 'Roll dice';
  }
  function breakdown(entry) {
    const list=document.createElement('dl');
    function line(label,faces,value) {
      const term=document.createElement('dt'), detail=document.createElement('dd'), sum=document.createElement('strong');
      term.textContent=label;
      detail.textContent=faces;
      sum.textContent=value;
      detail.append(sum);
      list.append(term,detail);
    }
    if (entry.mode) {
      line(D20.names[entry.mode],entry.values.join(' vs '),entry.kept);
    } else for (const {sides,count,values,subtotal} of groups(entry)) {
      line(`${count}d${sides}`,count>1 ? values.join(' + ') : '',subtotal);
    }
    if (entry.bonus) line('Modifier','',sign(entry.bonus).trim());
    line('Total','',entry.total);
    return list;
  }
  detailsButton.addEventListener('click',()=>{
    byId('results').replaceChildren(breakdown(landed));
    details.showModal();
  });
  function previewRoll(entry) {
    if (entry.mode) readout(D20.names[entry.mode],'1d20'+sign(entry.bonus));
    else readout('Your roll',entry.pool.length ? notation(entry) : 'Pick a die');
  }
  function updateSetup() {
    D20.clear();
    previewRoll(current());
    updateSteps();
  }
  let trayKey;
  function prepare(entry,reset=false) {
    const physical=D20.physical(entry), next=JSON.stringify(physical);
    if (reset || trayKey!==next) dice.ready(physical);
    trayKey=next;
  }
  function ready() {
    for (const [sides,row] of rows) {
      if (pool.has(sides)) continue;
      row.remove();
      rows.delete(sides);
    }
    for (const [sides,count] of pool) {
      if (!rows.has(sides)) makeRow(sides);
      rows.get(sides).querySelector('input').value=count;
    }
    for (const [sides,button] of tiles) {
      button.querySelector('.badge').textContent=pool.get(sides)||'';
      button.classList.toggle('active',pool.has(sides));
    }
    updateSetup();
    prepare(current(),true);
  }

  let backgroundSize;
  function draw() {
    const tray = byId('tray'), landscape = byId('landscape');
    const size=[landscape.clientWidth,landscape.clientHeight,tray.clientWidth,tray.clientHeight,devicePixelRatio].join();
    if (size!==backgroundSize) {
      paintLandscape(landscape,tray.clientWidth,tray.clientHeight);
      backgroundSize=size;
    }
    dice.resize();
  }
  draw();
  ready();
  let scheduled;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(scheduled);
    scheduled = requestAnimationFrame(draw);
  });

  const stage=byId('stage'), guide=byId('tiltGuide'), level=byId('level');
  let tiltX=0, tiltY=0, drag, tiltFrame;
  function tilt(x,y) {
    const magnitude=Math.max(1,Math.hypot(x,y));
    tiltX=x/magnitude;
    tiltY=y/magnitude;
    level.hidden=!tiltX && !tiltY;
    guide.querySelector('span').hidden=!level.hidden;
    if (!tiltFrame) tiltFrame=requestAnimationFrame(()=>{
      tiltFrame=0;
      dice.tilt(tiltX,tiltY);
    });
  }
  function levelTray() {
    drag=null;
    tilt(0,0);
  }
  function beginTilt(event) {
    if (!event.isPrimary || event.button!==0 || level.contains(event.target)) return;
    stage.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  }
  stage.addEventListener('pointerdown',beginTilt);
  guide.addEventListener('pointerdown',beginTilt);
  stage.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.id) return;
    const range=.36*Math.min(stage.clientWidth,stage.clientHeight);
    tilt(tiltX+(event.clientX-drag.x)/range,tiltY+(event.clientY-drag.y)/range);
    drag.x=event.clientX;
    drag.y=event.clientY;
  });
  stage.addEventListener('lostpointercapture',()=>{ drag=null; });
  level.addEventListener('click',levelTray);
  stage.addEventListener('dblclick',levelTray);
  stage.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const movement={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (event.key==='Home') levelTray();
    else if (movement[event.key]) {
      const [x,y]=movement[event.key];
      tilt(tiltX+x*.16,tiltY+y*.16);
    } else return;
    event.preventDefault();
  });

  function updateSteps() {
    const remaining=limit-quantity();
    rollButton.disabled=rolling || !pool.size;
    byId('saveCombo').disabled=rolling || !pool.size;
    combos.setBusy(rolling);
    quick.disabled=rolling;
    quick.title=`Roll d20${sign(bonus)}`+(mode ? ` with ${mode}` : '');
    for (const input of modes) input.disabled=rolling;
    byId('reset').disabled=rolling || (!pool.size && !bonus && !mode);
    byId('pickerLabel').textContent=remaining ? 'Add dice' : `${limit} dice maximum`;
    for (const button of types.children) button.disabled=rolling || !remaining;
    for (const [sides,row] of rows) {
      const field=row.querySelector('input');
      field.max=remaining+pool.get(sides);
      field.readOnly=rolling;
      field.previousElementSibling.disabled=rolling;
      field.nextElementSibling.disabled=rolling || !remaining;
    }
    for (const field of modifiers) {
      if (field!==document.activeElement) field.value=bonus;
      field.readOnly=rolling;
      field.previousElementSibling.disabled=rolling || bonus<=-999;
      field.nextElementSibling.disabled=rolling || bonus>=999;
    }
  }
  function updateModifier(field,commit) {
    if (rolling) return;
    const next=Math.max(-999,Math.min(999,Math.trunc(field.valueAsNumber)||0));
    if (commit) field.value=next;
    if (bonus===next) return;
    bonus=next;
    if (landed) prepare(current(),true);
    updateSetup();
  }
  for (const field of modifiers) {
    field.addEventListener('focus',()=>field.select());
    field.addEventListener('input',()=>updateModifier(field,false));
    field.addEventListener('blur',()=>updateModifier(field,true));
  }
  byId('quickModifier').addEventListener('keydown',event=>{
    if (event.key==='Enter') rollD20();
  });
  byId('controls').addEventListener('keydown', event=>{
    if (event.key==='Enter' && event.target.matches('input')) {
      event.target.blur();
      roll();
    }
  });
  for (const button of document.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      const field=button.parentElement.querySelector('input');
      field.stepUp(Number(button.dataset.step));
      updateModifier(field,true);
    });
  }
  byId('reset').addEventListener('click',()=>{
    combos.showDice();
    pool.clear();
    setMode(null);
    bonus=0;
    ready();
  });

  function save() {
    try { localStorage.setItem(key,JSON.stringify(records)); } catch {}
  }
  function setRolling(value) {
    rolling = value;
    expandColors.disabled=value;
    updateSteps();
  }
  function roll(shortcut) {
    if (rolling || document.querySelector('dialog[open]')) return;
    if (document.activeElement.matches('input')) document.activeElement.blur();
    const entry=shortcut || current();
    if (!entry.pool.length) return;
    D20.clear();
    prepare(entry);
    setRolling(true);
    previewRoll(entry);
    dice.roll(values => {
      const result={...entry,notation:notation(entry),values,at:new Date().toISOString()};
      const {total,kept}=D20.resolve(result);
      result.total=total;
      result.kept=kept;
      records.unshift(result);
      records.length = Math.min(records.length,50);
      save();
      setRolling(false);
      const natural=kept===1 || kept===20;
      const label=natural ? `Natural ${kept}` : D20.names[entry.mode] || 'Total';
      readout(label,total,result);
      D20.react(kept,sound.getAttribute('aria-pressed')==='true');
      if (history.open) listHistory();
    }, hit);
  }
  rollButton.addEventListener('click',()=>roll());
  let tabbing = false;
  document.addEventListener('pointerdown', () => { tabbing = false; });
  document.addEventListener('keydown', event => {
    if (event.key==='Tab') tabbing = true;
    if (event.code!=='Space' || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (event.target.matches('input[type=checkbox]') ||
        (tabbing && event.target.matches('button') && event.target!==rollButton)) return;
    event.preventDefault();
    if (!event.repeat) roll();
  });

  function restore(entry) {
    pool.clear();
    setMode(entry.mode);
    for (const [sides,count] of entry.pool) pool.set(sides,count);
    bonus=entry.bonus;
    // A saved roll may use the same dice in a different order.
    rows.clear();
    byId('pool').replaceChildren();
    ready();
  }
  function reroll(entry) {
    if (rolling) return;
    history.close();
    combos.showDice();
    restore(entry);
    roll();
  }
  function listHistory() {
    const entries = byId('entries');
    entries.replaceChildren();
    const clock = new Intl.DateTimeFormat([], {hour:'numeric',minute:'2-digit'});
    for (const entry of records) {
      const item = document.createElement('li');
      const title = document.createElement('div');
      title.textContent = entry.notation;
      const time = document.createElement('time');
      time.dateTime = entry.at;
      const date=new Date(entry.at);
      time.textContent = Number.isFinite(+date) ? clock.format(date) : '';
      time.title = date.toLocaleDateString();
      title.append(time);
      const total = document.createElement('strong');
      total.textContent = entry.total;
      item.append(title,total);
      if (entry.pool) {
        const info=document.createElement('details'), summary=document.createElement('summary');
        summary.textContent=entry.values.length===1 && !entry.bonus ? 'Roll details' : arithmetic(entry);
        info.append(summary);
        info.addEventListener('toggle',()=>info.append(breakdown(entry)),{once:true});
        const again=document.createElement('button');
        again.textContent='Reroll';
        again.setAttribute('aria-label',`Reroll ${entry.notation}`);
        again.disabled=rolling;
        again.addEventListener('click',()=>reroll(entry));
        item.append(info,again);
      } else {
        const detail = document.createElement('small');
        detail.textContent = entry.values.join(' + ') + sign(entry.bonus);
        item.append(detail);
      }
      entries.append(item);
    }
    byId('clear').hidden = !records.length;
  }
  byId('historyButton').addEventListener('click', () => {
    listHistory();
    history.showModal();
    byId('entries').scrollTop = 0;
  });
  for (const dialog of [history,gallery,details,byId('comboDialog')]) {
    dialog.querySelector('.dialog-header button').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{
      if (event.target!==dialog) return;
      const box=dialog.getBoundingClientRect();
      if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
    });
  }
  byId('clear').addEventListener('click',() => {
    records = [];
    save();
    listHistory();
  });
  const fullscreen = byId('fullscreen');
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click',() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  document.addEventListener('fullscreenchange',() => {
    fullscreen.setAttribute('aria-pressed',!!document.fullscreenElement);
    fullscreen.title = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });

  // Short, dry impacts driven by the closing speed at contact.
  let audio;
  sound.addEventListener('click',() => {
    const enabled = sound.getAttribute('aria-pressed')!=='true';
    if (enabled) {
      audio ||= new AudioContext();
      audio.resume();
      D20.loadSound();
    } else D20.quiet();
    sound.setAttribute('aria-pressed',enabled);
    sound.title = `Turn ${enabled ? 'off' : 'on'} dice sounds`;
  });
  function hit(strength,count) {
    if (!audio || sound.getAttribute('aria-pressed')!=='true') return;
    const amount = Math.min(count,2);
    for (let i=0; i<amount; i++) {
      const buffer = audio.createBuffer(1,Math.floor(.056*audio.sampleRate),audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j=0; j<data.length; j++) data[j] = (Math.random()*2-1)*Math.exp(-j/data.length*6);
      const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = 1150+Math.random()*2000;
      filter.Q.value = 2;
      gain.gain.value = .68*strength/Math.sqrt(amount);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(audio.currentTime+i*.018);
    }
  }
})();
