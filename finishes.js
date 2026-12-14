// The material tiles are drawn once, then shared by WebGL and the canvas renderer.
const DiceFinishes = (() => {
  const list = [
    { name:'Amethyst', tint:'#8947ec57', colors:['11072f','5520ad','d994ff','ffdf91'], transmission:.25 },
    { name:'Ember', tint:'#f05a2552', colors:['25050b','a51f12','ff9820','fff4e9'], transmission:0 },
    { name:'Glacier', tint:'#41b9ff50', colors:['002d78','049de5','adf7ff','071b39'], transmission:.48,
      darkInk:true, spark:'#daffff' },
    { name:'Jade', tint:'#22dc9e40', colors:['011515','01604e','56df9b','b9ffda'], transmission:.48 },
    { name:'Chardalyn', tint:'#ac59fa59', colors:['070611','261339','a576fa','ffe0ff'], transmission:.06,
      paint:shards, spark:'#f3aeff' },
    { name:'Yeti', tint:'#9aabcc52', colors:['0e1526','425168','c8def5','fff4d0'], transmission:0,
      paint:fur },
    { name:'Snow', tint:'#d5f3ff52', colors:['83b3d9','daedff','ffffff','10355b'], transmission:.06,
      paint:snow, darkInk:true, spark:'#ffffff' },
    { name:'Pinewood', tint:'#dc863e55', colors:['4c210d','b8682c','ffd286','fff3bd'], transmission:0,
      paint:wood },
    { name:'Ruby', tint:'#f82c6959', colors:['30051a','ac0636','ff6081','fff0b1'], transmission:.19,
      paint:shards, spark:'#ffe6a6' },
    { name:'Aurora', tint:'#14f5ba49', colors:['011732','026052','5affe4','eeffcf'], transmission:.27,
      liquid:['#9affef','#04efac','#008e91','#402897'], spark:'#d0fffd' },
    { name:'Sunblight', tint:'#ff7f184f', colors:['2d0610','9b230a','ffb334','fff5ce'], transmission:.19,
      liquid:['#fff695','#ffb109','#f04c06','#ab1021'], spark:'#ffdc72' },
    { name:'Citrine', tint:'#ffdb245c', colors:['ae6200','f7ce06','fff890','452603'], transmission:.16,
      darkInk:true, spark:'#fff7ab' }
  ];
  // Keep the shader IDs and starting color independent of gallery order.
  const defaultIndex = 2; // Glacier
  const order = [8,1,7,10,11,3,9,2,5,0,4,6];
  const tiles = new Map();
  const tau = Math.PI*2;
  function tile(index) {
    if (tiles.has(index)) return tiles.get(index);
    const finish=list[index], colors=finish.colors.map(hex=>'#'+hex);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    let seed=873+index;
    function rand() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    const base=ctx.createLinearGradient(0,0,220,512);
    [2,1,0,1,2,1,0].forEach((i,j)=>base.addColorStop(j/6,colors[i]));
    ctx.fillStyle=base;
    ctx.fillRect(0,0,512,512);
    (finish.paint || marbling)(ctx,colors,rand,finish);
    tiles.set(index,canvas);
    return canvas;
  }

  function marbling(g,colors,rand) {
    for (let i=-100;i<612;i++) {
      g.beginPath();
      for (let x=0;x<=512;x+=2) {
        const y=i+43*Math.sin(i*.013+x*.02)+26*Math.cos(i*.037-x*.03);
        g.lineTo(x,y+6*Math.sin(y*.15+x*.14)+2*Math.cos(x*.44+i*.091));
      }
      g.strokeStyle=colors[i%3===0 ? 0 : 2]+(i%9 ? '34' : 'b0');
      g.stroke();
      g.fillStyle=colors[3];
      g.fillRect(512*rand(),512*rand(),1.5,1.5);
    }
  }

  function shards(g,colors,rand,finish) {
    const dark=finish.name==='Chardalyn';
    // Triangulate an irregular lattice, with a different cut of light on every facet.
    const grid=Array.from({length:10},(_,y)=>Array.from({length:10},(_,x)=>
      [(x+rand()-.9)*72,(y+rand()-.9)*72]));
    function facet(a,b,c) {
      const fill=g.createLinearGradient(...a,...c);
      const lit=rand();
      fill.addColorStop(0,dark ? (lit<.76 ? '#090816' : '#3d215b') : (lit<.5 ? '#41051e' : '#ee164e'));
      fill.addColorStop(1,dark ? (lit<.85 ? '#291941' : '#613c91') : (lit<.6 ? '#ad072f' : '#ff7996'));
      g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath();
      g.fillStyle=fill;g.fill();
      g.strokeStyle=colors[2]+'38';g.stroke();
    }
    for (let y=1;y<grid.length;y++) for(let x=1;x<grid[y].length;x++) {
      const a=grid[y-1][x-1], b=grid[y-1][x], c=grid[y][x], d=grid[y][x-1];
      if(rand()<.5){facet(a,b,c);facet(c,d,a);} else {facet(a,b,d);facet(b,c,d);}
    }
    if (dark) {
      for (let i=0;i<5;i++) {
        let x=30+i*110;
        const crack=new Path2D();
        crack.moveTo(x,-10);
        for(let y=0;y<550;y+=18+rand()*32) {
          x+=rand()*75-38;
          crack.lineTo(x,y);
          if(rand()<.42) {
            crack.lineTo(x+32,y+10);crack.lineTo(x+47,y+41);crack.moveTo(x,y);
          }
        }
        g.lineJoin='round';
        for(const [width,color] of [[24,'#7825ee36'],[11,'#8d2eff70'],[5,'#ca64ff'],[1.8,'#fff1fc']]) {
          g.strokeStyle=color;g.lineWidth=width;g.stroke(crack);
        }
      }
    } else {
      for(let i=0;i<280;i++) {
        g.fillStyle=rand()<.5?'#ffc45ba8':'#fff5b7bc';
        const x=512*rand(), y=512*rand(), r=1+rand()*5;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+r,y-r*.6);g.lineTo(x+1,y+r);g.fill();
      }
    }
  }

  function fur(g,colors,rand) {
    g.fillStyle=colors[0];g.fillRect(0,0,512,512);
    for(let i=0;i<7800;i++) {
      const x=rand()*604-60, y=rand()*610-90;
      const bend=23*Math.sin(x*.029+y*.014)+12*Math.cos(y*.044);
      const length=30+rand()*50;
      const shade=rand()+.24*Math.cos(y*.053+x*.023);
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+bend,y+length*.6,x+bend+17,y+length);
      g.strokeStyle=shade>.98 ? '#e3f3fff0' : shade>.59 ? '#97b5d4a4' : shade>.24 ? '#435872df' : '#132135c9';
      g.lineWidth=1+rand()*3;g.stroke();
    }
    for(let i=0;i<3;i++) {
      const x=68+i*64;
      g.beginPath();g.moveTo(x,410+i*16);
      g.quadraticCurveTo(x+60,215,x+238,52-i*8);
      g.quadraticCurveTo(x+98,227,x,410+i*16);
      g.fillStyle='#081324';g.fill();
      g.strokeStyle='#aaf5ff';g.lineWidth=3;g.stroke();
    }
  }
  function snow(g,colors,rand) {
    g.fillStyle='#f7fdff90';g.fillRect(0,0,512,512);
    for(let i=0;i<24;i++) {
      g.save();
      g.translate(35+(i%5)*104+rand()*38,22+Math.floor(i/5)*105+rand()*52);
      g.rotate(rand()*tau);
      const r=19+rand()*43;
      g.beginPath();
      for(let arm=0;arm<6;arm++) {
        g.moveTo(0,0);g.lineTo(0,r);
        for(const y of [.41,.67]) {
          g.moveTo(-r*.21,(y+.18)*r);g.lineTo(0,y*r);g.lineTo(r*.21,(y+.18)*r);
        }
        g.rotate(tau/6);
      }
      g.lineWidth=7;g.strokeStyle='#448fc6be';g.stroke();
      g.lineWidth=2;g.strokeStyle=colors[2];g.stroke();
      g.restore();
    }
    g.fillStyle='#ffffffbb';
    for(let i=0;i<850;i++) g.fillRect(rand()*512,rand()*512,rand()*4,rand()*4);
  }
  function wood(g,colors,rand) {
    g.fillStyle='#b76629';g.fillRect(0,0,512,512);
    const knots=[[111,162],[344,313],[461,81]];
    for(let i=-35;i<560;i++) {
      g.beginPath();
      for(let x=0;x<=514;x+=3) {
        let y=i+9*Math.sin(x*.025+i*.016)+4*Math.sin(i*.16+x*.023);
        for(const [cx,cy] of knots) {
          const d=Math.hypot((x-cx)*.55,i-cy);
          y+=Math.sign(i-cy)*32*Math.exp(-d*d/1600);
        }
        g.lineTo(x,y+rand()*1.7);
      }
      const dark=i%18<3;
      g.strokeStyle=dark ? colors[0]+'ce' : rand()>.43 ? colors[2]+'66' : '#5a180939';
      g.lineWidth=dark?1.8:1.2;g.stroke();
    }
    for(const [x,y] of knots) {
      for(let r=22;r>0;r-=2) {
        g.beginPath();g.ellipse(x,y,r*1.75,r,-.17,0,tau);
        g.fillStyle=r<7 ? colors[0] : r%6 ? '#97431a' : '#d7833a';g.fill();
      }
    }
  }
  return { list, order, defaultIndex, tile };
})();
