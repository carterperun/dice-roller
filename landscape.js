// A still winter panorama. The horizon, moon and village are placed relative
// to the tray, so they stay in view when the controls move below it.
function paintLandscape(canvas,trayWidth,trayHeight) {
  const ctx=canvas.getContext('2d');
  const ratio=Math.min(devicePixelRatio,2);
  const w=canvas.clientWidth, fullHeight=canvas.clientHeight;
  const h=Math.min(fullHeight,trayHeight*1.19);
  const unit=Math.min(trayWidth,h);
  canvas.width=Math.round(w*ratio);
  canvas.height=Math.round(fullHeight*ratio);
  ctx.scale(ratio,ratio);
  let seed=7431;
  function random() {
    seed=Math.imul(1664525,seed)+1013904223>>>0;
    return seed/4294967296;
  }
  const between=(low,high)=>low+(high-low)*random();
  const tau=Math.PI*2;
  function gradient(y1,y2,stops) {
    const g=ctx.createLinearGradient(0,y1,0,y2);
    for (const [at,color] of stops) g.addColorStop(at,color);
    return g;
  }
  function glow(x,y,rx,ry,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    ctx.fillStyle=g;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function fill(color,...points) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function dot(x,y,r,color) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function line(color,width,...points) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }

  ctx.fillStyle=gradient(0,h,[
    [0,'#020711'],[.13,'#0a192b'],[.3,'#20324b'],[.47,'#45627a'],
    [.6,'#273948'],[1,'#02070e']
  ]);
  ctx.fillRect(0,0,w,fullHeight);
  glow(.29*w,.2*h,.42*w,.23*h,'#24577369');
  glow(.83*w,.22*h,.32*w,.31*h,'#64409140');

  // Layer fine individual rays along the folded lower edge of the aurora.
  function curtain(baseline,amplitude,phase,colors) {
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const g=gradient(-h*.23,h*.038,[[0,'transparent'],[.42,colors[0]],[.73,colors[1]],
      [.83,colors[2]],[.86,colors[1]],[1,'transparent']]);
    ctx.fillStyle=g;
    for (let i=-.15*w;i<1.12*w;i+=.8) {
      const x=i/w;
      const u=x*13+phase+.5*Math.sin(x*17+phase);
      const y=baseline+amplitude*(.67*Math.sin(u)+.28*Math.sin(2*u+.4)+.08*Math.sin(x*54));
      const rays=.72+.12*Math.sin(i*.23)+.085*Math.cos(i*.09)+.16*random();
      ctx.save();
      ctx.translate(i,y*h);
      ctx.transform(1,0,.22-.46*x,.8+.22*Math.cos(x*10)+.11*random(),0,0);
      ctx.globalAlpha=rays*(.64+.34*Math.cos(1.4*u));
      ctx.fillRect(0,-h*.23,1.4,h*.27);
      ctx.restore();
    }
    ctx.restore();
  }
  curtain(.165,.067,1.72,['#413aae17','#3299cb1e','#74efd839']);
  curtain(.097,.064,-.74,['#125d8912','#21dfab38','#80fbd141']);
  for (let i=0;i<w*h/1440;i++) {
    const x=random()*w, y=random()*.37*h, r=.2+random()**6;
    ctx.globalAlpha=between(.2,.76);
    dot(x,y,r,'#e5fbff');
    if (r>1.1) {
      glow(x,y,7,7,'#bfe7ffbf');
      fill('#e5fcff',[x,y-4],[x+.65,y-.7],[x+3,y],[x+.65,y+.7],
        [x,y+4],[x-.65,y+.7],[x-3,y],[x-.65,y-.7]);
    }
  }
  ctx.globalAlpha=1;
  const mx=trayWidth*(trayWidth===w ? .48 : .123),my=h*.11,mr=.035*unit;
  glow(mx,my,mr*6,mr*6,'#8abeff60');
  glow(mx,my,mr*2.4,mr*2.4,'#a7cef48a');
  dot(mx,my,mr,gradient(my-mr,my+mr,[[0,'#d2e9ff'],[1,'#80a2c1']]));
  for (let i=0;i<91;i++) {
    const a=tau*random(), d=mr*.82*Math.sqrt(random());
    dot(mx+d*Math.cos(a),my+d*Math.sin(a),mr*between(.03,.16),'#4f698a22');
  }
  // Torn banks of cloud, with a narrow break around the moon.
  for (let i=0;i<210;i++) {
    const x=between(-.1,1.1)*w;
    const y=h*(.046*(i%6)+.033*Math.sin(x/w*13+i%6)+between(-.014,.014));
    if (Math.hypot(x-mx,y-my)<mr*1.15) continue;
    glow(x,y,w*between(.04,.16),unit*between(.012,.067),i%4 ? '#03091887' : '#47738f39');
  }
  dot(mx,my,mr,gradient(my-mr,my+mr,[[0,'#ddf0ff63'],[1,'#87aacc0b']]));
  glow(mx-.7*mr,my+.55*mr,mr*3.6,mr*.33,'#0a152de6');
  glow(mx+.7*mr,my+.78*mr,mr*2.9,mr*.21,'#14213bce');

  // Jagged ridge lines and alternating lit and shaded faces of the snow pack.
  function ridge(points,roughness) {
    const result=[];
    function segment(x,y,X,Y) {
      if (X-x<2.4) { result.push([x,y]); return; }
      const mid=between(.36,.64);
      const mx=x+(X-x)*mid;
      const my=y+(Y-y)*mid+between(-1,1)*roughness*(X-x)**.78;
      segment(x,y,mx,my);
      segment(mx,my,X,Y);
    }
    for (let i=1;i<points.length;i++) segment(...points[i-1],...points[i]);
    result.push(points.at(-1));
    return result;
  }
  function range(peaks,shade,snow,reflected) {
    const points=peaks.map(([x,y])=>[x*w,y*h]);
    for (let i=1;i<points.length;i++) {
      const left=points[i-1], right=points[i], outline=ridge([left,right],.31);
      fill(shade,...outline,[right[0],h],[left[0]-1,h]);
      const light=left[1]>right[1];
      const sign=light ? -1 : 1;
      const foot=outline.map(([x,y])=>{
        const depth=between(.027,.138)*unit*(light ? 1 : .56);
        return [x+depth*sign*.31,y+depth];
      });
      fill(light ? snow : reflected,...outline,...foot.reverse());
      for (let j=1;j<outline.length;j++) {
        const [x,y]=outline[j], [px,py]=outline[j-1];
        const length=between(.014,.115)*unit;
        const dx=length*sign*between(.15,.64);
        ctx.globalAlpha=between(.15,.85);
        fill((y-py)*sign>0 ? snow : shade,[px-1,py],[x+1,y],
          [x+dx*.61,y+length*.46],[x+dx*.38,y+length*.42],[x+dx,y+length]);
      }
      ctx.globalAlpha=1;
    }
  }
  range([[0,.24],[.045,.17],[.12,.29],[.22,.15],[.32,.26],[.4,.19],[.46,.26],
    [.6,.128],[.73,.26],[.8,.18],[.9,.32],[1,.21]],'#21304a','#637f99','#344b67');
  range([[0,.26],[.055,.34],[.113,.207],[.16,.285],[.19,.252],[.32,.37],[.48,.28],
    [.56,.32],[.63,.20],[.66,.231],[.695,.158],[.77,.34],[.88,.25],[.935,.32],[1,.17]],
    '#102137','#486881','#243955');
  glow(.47*w,.39*h,.78*w,.1*h,'#7293aa57');
  range([[0,.36],[.038,.296],[.12,.406],[.175,.36],[.24,.48],[.51,.34],[.59,.46],
    [.677,.34],[.75,.39],[.815,.31],[.916,.46],[1,.385]],'#0b1b2a','#2b435b','#1c3247');

  function pine(x,y,size,color,frost) {
    const breadth=size*between(.105,.19);
    ctx.fillStyle=color;
    ctx.fillRect(x-size*.01,y-size*.9,size*.02,size);
    for (let i=1;i<=10;i++) {
      const t=i/10, by=y-size+t*size*.92, b=breadth*t;
      const top=[x,by-size*.14];
      for (const side of [-1,1]) {
        const dx=b*side*between(.76,1.2);
        fill(color,top,[x+dx*.42,by-size*.033],[x+dx,by],[x+dx*.51,by-size*.004],[x,by+size*.045]);
        if (!frost) continue;
        fill(frost,[x,by-size*.11],[x+dx*.58,by-size*.037],[x+dx,by],
          [x+dx*.47,by-size*.01],[x+dx*.28,by-size*.03],[x,by-size*.025]);
      }
    }
  }
  const forestTop=ridge([[0,h*.44],[w*.23,h*.57],[w*.5,h*.46],[w*.73,h*.56],[w,h*.44]],.25);
  fill('#0a1524',...forestTop,[w,h],[0,h]);
  for (const [x,y] of forestTop) if (random()<.36) pine(x,y+2,unit*between(.018,.075),'#0a1524');
  glow(.15*w,.44*h,.65*w,.14*h,'#6486a76e');
  glow(.86*w,.48*h,.49*w,.18*h,'#7394b166');

  // Tapered, splintered trunks. The last branches are bare, with just a
  // narrow line of frost on the windward side of the larger limbs.
  function snag(x,y,size,lean,ink) {
    function limb(x,y,len,angle,r,depth) {
      const dx=Math.sin(angle)*len, dy=-Math.cos(angle)*len;
      const u=x+dx, v=y+dy;
      const nx=r*Math.cos(angle), ny=r*Math.sin(angle);
      const taper=depth ? .67 : .04;
      const knot=1.35*Math.sin(x*1.7+y*2.4);
      const ax=x+dx*.38+nx*knot, ay=y+dy*.38+ny*knot;
      const bx=u-dx*.32-nx*knot*.5, by=v-dy*.32-ny*knot*.5;
      fill(ink,[x-nx,y-ny],[ax-nx*.9,ay-ny*.9],[bx-nx*.66,by-ny*.66],
        [u-nx*taper,v-ny*taper],[u+nx*taper,v+ny*taper],[bx+nx*.66,by+ny*.66],
        [ax+nx*.9,ay+ny*.9],[x+nx,y+ny]);
      if (r>.95) {
        line('#7498b493',Math.max(.52,r*.21),[x+nx*.8,y+ny*.8],[ax+nx*.9,ay+ny*.9],
          [bx+nx*.66,by+ny*.66],[u+nx*taper,v+ny*taper]);
        if (Math.abs(dx)>Math.abs(dy)) {
          fill('#768ca57d',[ax,ay],[ax+r*.8,ay],[ax+.15*r,ay+r*4]);
        }
      }
      if (!depth) return;
      const bend=between(-.32,.32);
      limb(u,v,len*between(.69,.9),angle*.84+bend,r*.69,depth-1);
      const side=random()>.5 ? 1 : -1;
      limb(u,v,len*between(.48,.91),angle+side*between(.48,1.21),r*.48,depth-1);
      if (depth>2) limb(bx,by,len*.66,angle-side*between(.6,1.34),r*.41,depth-2);
    }
    limb(x,y,size*.268,lean,size*.022,size>unit*.21 ? 6 : 4);
    fill(ink,[x-size*.088,y+2],[x,y-size*.097],[x+size*.064,y]);
  }
  function drift(y,amplitude,top,bottom) {
    const pts=Array.from({length:19},(_,i)=>[i*w/18,y+amplitude*between(-1,1)]);
    const edge=ridge(pts,.094);
    fill(gradient(y-amplitude,y+amplitude*4,[[0,top],[1,bottom]]),...edge,[w,h],[0,h]);
    line('#9ab9d233',1,...edge);
  }
  drift(h*.51,unit*.018,'#425a72','#101c30');
  for (let i=0;i<46;i++) snag(random()*w,h*between(.51,.56),unit*between(.04,.16),between(-.32,.32),'#101f30');

  // Ruined timber fronts, partly buried in the drifts. Split rafters and
  // exposed boards interrupt the snow on each sagging roof.
  function house(x,y,size,mirror,lit) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale((mirror ? -1 : 1)*size/100,size/100);
    const oak='#08111e',dark='#030910',ice='#66859f';
    fill(oak,[-48,7],[-46,-44],[-20,-81],[7,-44],[49,-39],[44,7]);
    fill('#132035',[5,6],[8,-43],[48,-39],[44,5]);
    for (let i=-43;i<48;i+=5) {
      const top=i>5 ? -40 : -76+1.28*Math.abs(i+20);
      line(i%2 ? '#1d3044' : '#07121f',1.2,[i,top],[i-2,1]);
    }
    line('#26384a',2,[-43,-40],[7,-37],[47,-34]);
    line(oak,4,[-44,-40],[-46,2],[4,0],[7,-43],[46,-38],[44,3]);
    fill(dark,[-32,1],[-28,-31],[-13,-32],[-14,1]);
    line('#31465a',2,[-33,-12],[-12,-17]);
    line('#233748',2,[-30,-23],[-13,-21]);
    for (const [wx,wy] of [[-25,-54],[16,-29],[32,-27]]) {
      ctx.fillStyle=dark;
      ctx.fillRect(wx-2,wy-2,12,15);
      if (lit && wx===16) {
        ctx.fillStyle='#efa766';
        ctx.fillRect(wx,wy,8,10);
        glow(wx+4,wy+5,23,26,'#ff944759');
        line(oak,1.6,[wx+4,wy],[wx+4,wy+10]);
      }
      line('#263544',2,[wx-2,wy+7],[wx+10,wy+2]);
      line(ice,1.3,[wx-3,wy+12],[wx+9,wy+12]);
    }
    fill('#0c1725',[21,-50],[19,-82],[25,-81],[28,-85],[31,-46]);
    line('#54718c',2,[19,-82],[25,-81]);
    for (const offset of [6,17,28,39]) {
      line(oak,3,[-20+offset,-80+between(-4,4)],[10+offset,-36]);
    }
    fill('#1f344a',[-21,-84],[-2,-78],[6,-70],[16,-73],[32,-66],[54,-36],[8,-39]);
    fill('#425e79',[-54,-40],[-21,-86],[-2,-80],[4,-70],[17,-74],[34,-66],
      [51,-40],[29,-44],[7,-45],[-21,-76],[-47,-38]);
    fill('#87a6c2',[-54,-40],[-21,-86],[-2,-80],[-8,-76],[-21,-80],[-44,-48]);
    fill('#050d18',[-7,-69],[4,-66],[7,-59],[16,-62],[28,-46],[5,-49]);
    line('#17263a',3,[2,-73],[19,-46]);
    line('#081420',4,[-52,-36],[-21,-79],[7,-40],[52,-36]);
    line('#7698b6',1.7,[-21,-82],[8,-43],[52,-39]);
    for (let i=0;i<21;i++) {
      const a=between(6,51), b=-42+a*.094;
      fill('#80a8c9ad',[a,b],[a+1.9,b],[a+.63,b+between(3,14)]);
    }
    fill('#354f68',[-55,6],[-51,-11],[-42,-14],[-19,-6],[14,-9],[27,-6],[53,-14],[58,6]);
    ctx.restore();
  }
  function watchtower(x,y,s) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s/100,s/100);
    fill('#0a1422',[-16,1],[-12,-64],[10,-68],[16,1]);
    fill('#172a40',[-12,-62],[-5,-63],[-5,0],[-15,0]);
    for (let i=0;i<80;i++) {
      ctx.fillStyle=i%2 ? '#34496244' : '#020d1b6b';
      ctx.fillRect(between(-11,7),between(-62,-1),between(2,6),2);
    }
    fill('#040b16',[-15,-48],[-18,-67],[-16,-74],[-12,-70],[-6,-73],[2,-69],[16,-72],[17,-52]);
    for (let i=-15;i<=14;i+=7) {
      line('#14233a',1.5,[i,-49],[i-2,-77]);
      line('#5a7895',.8,[i,-69],[i-2,-80]);
    }
    line('#47657f',2,[-19,-49],[17,-53]);
    for (const x of [-10,0,8]) {
      ctx.fillStyle=x===0 ? '#d3935f' : '#1d3449';
      ctx.fillRect(x,-64,2,7);
    }
    glow(1,-61,12,11,'#f5a56a5e');
    fill('#101f30',[-20,-69],[-9,-87],[-3,-102],[2,-87],[12,-80],[20,-70]);
    fill('#526f89',[-20,-69],[-9,-88],[-3,-102],[-6,-84],[-11,-76],[-3,-80],[-7,-72]);
    line('#7b97ad',1,[-19,-69],[-7,-88],[-3,-101]);
    line('#091322',1.6,[-4,-94],[-7,-115]);
    fill('#201b2c',[-7,-114],[-18,-115],[-26,-112],[-34,-114],[-24,-108],[-28,-111],[-8,-108]);
    ctx.restore();
  }
  const lane=Math.min(.19*unit,Math.max(.086*trayWidth,(trayWidth-.94*h)/2));
  for (let i=0;i<20;i++) house(random()*w,between(.545,.58)*h,unit*between(.029,.075),i%2,i%6===0);
  glow(.45*w,h*.51,w*.82,h*.105,'#526f8b60');
  drift(.574*h,unit*.019,'#385875','#0b1424');
  const towerX=trayWidth-.53*lane;
  glow(towerX,.34*h,lane*1.5,h*.21,'#4c79976e');
  watchtower(towerX,.56*h,Math.min(unit*.31,lane*2.2));
  house(towerX-.12*lane,.61*h,.79*lane,true,false);
  house(w-.3*lane,.58*h,lane*.94,true,true);
  house(.45*lane,.614*h,1.12*lane,false,true);
  drift(h*.63,unit*.019,'#2d4862','#0a1322');
  // Ruined palisade and wind-scoured snow at the frozen edge of town.
  for (const origin of [0,trayWidth-lane*1.7,w-lane]) {
    let prev;
    for (let i=0;i<15;i++) {
      const x=origin+unit*.016*i, y=h*.688-unit*.02*Math.sin(.4*i);
      const top=[x+unit*between(-.016,.016),y-unit*between(.026,.078)];
      fill('#050e19',[x-3,y],top,[top[0]+3,top[1]+4],[x+3,y]);
      if (prev && i%5) line('#091625',unit*.005,prev,[x,y-.022*unit]);
      prev=[x,y-.022*unit];
    }
  }
  drift(.69*h,.018*unit,'#253d53','#060e1c');
  for (let i=0;i<430;i++) {
    ctx.fillStyle=i%2 ? '#85b4d227' : '#000c1a55';
    ctx.fillRect(random()*w,between(.68,.82)*h,between(2,47),between(.4,1.5));
  }
  snag(.084*lane,.725*h,.5*unit,.04,'#020914');
  snag(.89*lane,.77*h,.28*unit,-.19,'#060f1d');
  snag(trayWidth-.2*lane,.77*h,.39*unit,-.12,'#040c16');
  snag(w-.14*lane,.73*h,.6*unit,-.08,'#010711');
  drift(.766*h,.029*unit,'#192d41','#030915');
  for (const [x,angle] of [[.09,.24],[.23,-.27],[.83,.19],[.964,-.16]]) {
    snag(trayWidth*x,h*1.028,unit*between(.21,.39),angle,'#030911');
  }
  ctx.fillStyle=gradient(h*.67,h,[[0,'#02081200'],[.66,'#02091784'],[1,'#01060ce0']]);
  ctx.fillRect(0,h*.67,w,h*.33);
  for (let i=0;i<w*h/1230;i++) {
    const x=random()*w,y=random()*h;
    ctx.globalAlpha=between(.12,.64);
    const r=.28+random()**4*1.4;
    if (i%4) dot(x,y,r,'#b9d3eb');
    else line('#8cbad5',r*.65,[x,y],[x-4*r,y+3*r]);
  }
  ctx.globalAlpha=1;
}
