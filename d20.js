// A check is one logical d20, even when two physical dice are thrown.
const D20 = (() => {
  const names={advantage:'Advantage',disadvantage:'Disadvantage'};
  const single=pool=>pool.length===1 && pool[0][0]===20 && pool[0][1]===1;
  const physical=entry=>entry.mode ? [[20,2]] : entry.pool;
  function resolve(entry) {
    const {pool,values,mode,bonus}=entry;
    if (!single(pool)) return {total:values.reduce((sum,n)=>sum+n,bonus)};
    const [a,b]=values;
    const kept=mode==='advantage' ? Math.max(a,b) : mode==='disadvantage' ? Math.min(a,b) : a;
    return {kept,total:kept+bonus};
  }

  const overlay=document.getElementById('reaction');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const boom=new Audio();
  boom.preload='none';
  boom.volume=.65;
  boom.src='vine-boom.mp3';
  let cleanup;
  function quiet() {
    if (boom.paused) return;
    boom.pause();
    boom.currentTime=0;
  }
  function clear() {
    clearTimeout(cleanup);
    overlay.replaceChildren();
    quiet();
  }
  function confetti() {
    const {clientWidth:w,clientHeight:h}=overlay;
    const colors=['#ffda51','#ff758e','#92ffcf','#9eefff','#c599ff','#fff9dd'];
    const pieces=document.createDocumentFragment();
    for (let i=0;i<Math.min(112,Math.ceil(w/5));i++) {
      const piece=document.createElement('i');
      const side=i%2 ? 1 : -1;
      piece.style.background=colors[i%colors.length];
      piece.style.left=side===1 ? '9%' : '91%';
      pieces.append(piece);
      const distance=w*side*(.12+Math.random()*.64);
      const peak=h*(.4+Math.random()*.62);
      const spin=360+Math.random()*720;
      const frames=Array.from({length:17},(_,j)=>{
        const t=j/16;
        const x=distance*t+7*Math.sin(i+12*t), y=-4*peak*t*(1-t)+h*.2*t;
        return {transform:`translate(${x}px,${y}px) rotate(${t*spin}deg) rotateX(${t*spin*2}deg)`,
          opacity:Math.min(1,(1-t)*4)};
      });
      piece.animate(frames,{duration:1250+Math.random()*550,delay:Math.random()*140,fill:'both'});
    }
    overlay.append(pieces);
  }
  function react(kept,soundOn) {
    if (kept!==1 && kept!==20) return;
    if (kept===1 && soundOn) boom.play().catch(()=>{});
    if (kept===20 && !reduced.matches) confetti();
    else {
      const mark=document.createElement('span');
      mark.textContent=kept===1 ? ':(' : '✦ 20 ✦';
      mark.className=kept===1 ? 'frown' : 'stars';
      overlay.append(mark);
      if (!reduced.matches) mark.animate([
        {transform:'scale(.65)',opacity:0},
        {transform:'scale(1.08)',opacity:1,offset:.14},
        {transform:'scale(1)',opacity:1,offset:.72},
        {transform:'scale(1)',opacity:0}
      ],{duration:1250,fill:'forwards'});
    }
    cleanup=setTimeout(clear,kept===20 ? 2000 : 1450);
  }
  return {names,single,physical,resolve,clear,react,quiet,loadSound:()=>{
    boom.preload='auto';
    boom.load();
  }};
})();
