function createCombos({current,valid,notation,selected,play}) {
  const el=id=>document.getElementById(id);
  const key='dice-roller.combos';
  const tabs=[el('poolLabel'),el('savedTab')], list=el('combos');
  const dialog=el('comboDialog'), form=el('comboForm'), name=el('comboName');
  const replace=el('replaceDice'), remove=el('deleteCombo'), error=el('comboError');
  const finishes=DiceFinishes.list;
  const colorIndex=entry=>finishes.findIndex(finish=>finish.name===entry.color);
  let combos=[], editing, color, busy=false;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) combos=saved.filter(entry=>valid(entry) &&
      typeof entry.name==='string' && entry.name.trim() && colorIndex(entry)>=0);
  } catch {}

  function showTab(active) {
    for (const tab of tabs) {
      tab.setAttribute('aria-selected',tab===active);
      tab.tabIndex=tab===active ? 0 : -1;
      el(tab.getAttribute('aria-controls')).hidden=tab!==active;
    }
  }
  for (const tab of tabs) {
    tab.addEventListener('click',()=>showTab(tab));
    tab.addEventListener('keydown',event=>{
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const next=event.key==='Home' ? tabs[0] : event.key==='End' ? tabs[1] : tabs[1-tabs.indexOf(tab)];
      showTab(next);
      next.focus();
    });
  }
  function render() {
    list.replaceChildren();
    el('emptyCombos').hidden=!!combos.length;
    for (const entry of combos) {
      const row=document.createElement('li');
      const finish=finishes[colorIndex(entry)];
      row.style.setProperty('--tag',finish.tint.slice(0,7));
      const roll=document.createElement('button'), edit=document.createElement('button');
      roll.innerHTML='<span></span><small></small>';
      roll.firstChild.textContent=entry.name;
      roll.lastChild.textContent=notation(entry);
      roll.title=`Roll ${entry.name} · ${notation(entry)} · ${entry.color}`;
      roll.setAttribute('aria-label',roll.title);
      roll.addEventListener('click',()=>play(entry,colorIndex(entry)));
      edit.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 12-12 4 4-12 12-5 1zM13 7l4 4"/></svg>';
      edit.title=`Edit ${entry.name}`;
      edit.setAttribute('aria-label',edit.title);
      edit.setAttribute('aria-haspopup','dialog');
      edit.addEventListener('click',()=>open(entry));
      row.append(roll,edit);
      list.append(row);
    }
  }
  const swatches=new Map();
  function choose(index) {
    color=index;
    el('comboColorName').textContent=finishes[index].name;
    for (const [i,button] of swatches) button.setAttribute('aria-pressed',i===index);
  }
  for (const index of DiceFinishes.order) {
    const finish=finishes[index], button=document.createElement('button');
    button.type='button';
    button.style.setProperty('--tag',finish.tint.slice(0,7));
    button.title=finish.name;
    button.setAttribute('aria-label',finish.name);
    button.addEventListener('click',()=>choose(index));
    el('comboColors').append(button);
    swatches.set(index,button);
  }
  function open(entry) {
    if (busy) return;
    editing=entry;
    const setup=current();
    el('comboTitle').textContent=entry ? 'Edit combination' : 'Save combination';
    name.value=entry?.name || '';
    name.setCustomValidity('');
    choose(entry ? colorIndex(entry) : selected());
    el('comboFormula').textContent=notation(entry || setup);
    replace.checked=false;
    el('replaceLabel').hidden=!entry || !setup.pool.length || notation(entry)===notation(setup);
    replace.nextElementSibling.textContent=`Use current roll: ${notation(setup)}`;
    remove.hidden=!entry;
    remove.textContent='Delete';
    error.textContent='';
    dialog.showModal();
    name.select();
  }
  function store(next) {
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch {
      error.textContent='Could not save. Check that browser storage is enabled.';
      return;
    }
    combos=next;
    dialog.close();
    render();
    showTab(tabs[1]);
    tabs[1].focus({preventScroll:true});
  }
  el('saveCombo').addEventListener('click',()=>open());
  name.addEventListener('input',()=>name.setCustomValidity(''));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!name.value.trim()) {
      name.setCustomValidity('Enter a name.');
      name.reportValidity();
      return;
    }
    const {pool,bonus,mode}=editing && !replace.checked ? editing : current();
    const combo={name:name.value.trim(),color:finishes[color].name,pool,bonus,mode};
    store(editing ? combos.map(item=>item===editing ? combo : item) : [combo,...combos]);
    if (!editing) el('savedPanel').scrollTop=0;
  });
  remove.addEventListener('click',()=>{
    if (remove.textContent==='Delete') remove.textContent='Confirm delete';
    else store(combos.filter(item=>item!==editing));
  });
  render();
  return {
    showDice:()=>showTab(tabs[0]),
    setBusy(value) {
      busy=value;
      el('savedPanel').inert=value;
    }
  };
}
