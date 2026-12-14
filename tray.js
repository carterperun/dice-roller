// The rails, mat and dice share a perspective camera and the same eight wall
// planes. Cache the stationary parts; only the contacts change during a roll.
function createTray(pad,shadows) {
  const ctx=pad.getContext('2d'), light=shadows.getContext('2d');
  const {x,y,cut}=DicePhysics.tray;
  const camera=new THREE.PerspectiveCamera();
  const distance=50, tilt=.395;
  camera.position.set(0,-Math.sin(tilt)*distance,Math.cos(tilt)*distance);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const home=camera.quaternion.clone(), toTray=new THREE.Quaternion(), toWorld=new THREE.Quaternion();
  const vertical=new THREE.Vector3(0,0,1), up=vertical.clone();
  const v=new THREE.Vector3();
  let w,h,scale;
  let accent='#adf7ff';
  function setAccent(color) {
    if (color===accent) return;
    accent=color;
    if (w) {
      ctx.clearRect(0,0,w,h);
      paint();
    }
  }
  function project(a,b,z=0) {
    v.set(a,b,z).project(camera);
    return [(1+v.x)*w/2,(1-v.y)*h/2];
  }
  function rim(extra,z=0) {
    const a=x+extra, b=y+extra, c=cut+extra*(2-Math.SQRT2);
    return [[-a+c,b],[a-c,b],[a,b-c],[a,c-b],[a-c,-b],[c-a,-b],[-a,c-b],[-a,b-c]]
      .map(([px,py])=>project(px,py,z));
  }
  function path(points,context=ctx) {
    context.beginPath();
    for (const p of points) context.lineTo(...p);
    context.closePath();
  }
  function polygon(points,color) {
    path(points);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function stroke(points,color,thickness=1,closed=true) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    if (closed) ctx.closePath();
    ctx.strokeStyle=color;
    ctx.lineWidth=thickness;
    ctx.stroke();
  }
  function gradient(start,end,colors) {
    const g=ctx.createLinearGradient(...start,...end);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  const mix=(a,b,t)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t];
  function halo(context,[px,py],rx,ry,color) {
    context.save();
    context.translate(px,py);
    context.scale(rx,ry);
    const g=context.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    g.addColorStop(.44,color);
    g.addColorStop(1,'transparent');
    context.fillStyle=g;
    context.fillRect(-1,-1,2,2);
    context.restore();
  }
  function snowflake() {
    const tau=2*Math.PI;
    const motif=(u,v)=>project(u*x/7,v*y/4.6);
    const point=(r,a)=>motif(r*Math.cos(a),r*Math.sin(a));
    const ice=accent+'70', cool=accent+'36';
    const ring=(r,color,weight=1)=>stroke(Array.from({length:192},(_,i)=>point(r,i*tau/192)),color,weight);
    ring(3.76,cool); ring(3.54,ice,1.2); ring(3.46,cool); ring(2.63,cool);
    for (let i=0;i<120;i++) {
      const a=i*tau/120;
      stroke([point(3.59,a),point(i%5 ? 3.66 : 3.78,a)],ice,.85,false);
    }
    for (let i=0;i<6;i++) {
      const a=tau*i/6+tau/12, b=a+tau/12;
      const at=(r,k)=>motif(r*Math.cos(a)-k*Math.sin(a),r*Math.sin(a)+k*Math.cos(a));
      stroke([at(0,0),at(3.62,0)],ice,1.7,false);
      for (const [base,len] of [[1.29,.85],[1.63,.76],[2.18,.64],[2.53,.43]]) {
        stroke([at(base+len,-len),at(base,0),at(base+len,len)],ice,1.4,false);
      }
      const tip=[at(4.04,0),at(3.48,.14),at(3.1,0),at(3.48,-.14)];
      polygon(tip,accent+'52');
      stroke(tip,ice);
      stroke([point(2.41,b),point(1.36,a),point(2.41,b-tau/6)],cool,1.5,false);
      const crystal=[point(3.26,b),point(2.68,b+.08),point(2.28,b),point(2.68,b-.08)];
      stroke(crystal,ice);
      polygon(crystal,accent+'24');
    }
    for (const sign of [-1,1]) {
      stroke([motif(sign*4.06,0),motif(sign*6.33,0)],ice);
      for (const r of [4.5,5.3,6.1]) {
        const star=Array.from({length:8},(_,i)=>{
          const size=i%2 ? .07 : r===5.3 ? .36 : .16;
          return motif(sign*r+size*Math.cos(i*tau/8),size*Math.sin(i*tau/8));
        });
        polygon(star,ice);
      }
    }
  }
  // Fine, non-repeating-at-screen-scale flecks in the velvet.
  function nap() {
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const t=tile.getContext('2d');
    const image=t.createImageData(192,192);
    let seed=38341;
    for (let i=0;i<image.data.length;i+=4) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const a=seed>>>24;
      image.data[i]=image.data[i+1]=image.data[i+2]=a>128 ? 255 : 0;
      image.data[i+3]=a>128 ? (a-128)*.088 : (128-a)*.33;
    }
    t.putImageData(image,0,0);
    return ctx.createPattern(tile,'repeat');
  }
  const fabric=nap();
  function paint() {
    const silver=gradient([.04*w,.19*h],[.92*w,.86*h],
      ['#668ba9','#dcf8ff','#5885a1','#b8f7fc','#5985a3','#d4edff','#7899b0']);
    const outer=rim(.52,1), base=rim(.52,-.48), inner=rim(0,1), bed=rim(0);
    halo(ctx,project(0,-.65*y,-1.3),1.23*x*scale,.78*y*scale,'#010211bc');
    polygon(base,'#061624');
    stroke(base,'#030d1a',3);
    // Dark slate apron, with two polished silver strips.
    for (let i=0;i<8;i++) {
      const j=(i+1)%8;
      const boards=[outer[i],outer[j],base[j],base[i]];
      polygon(boards,gradient(outer[i],base[i],['#48627d','#082134','#233c53','#020b16']));
      stroke(boards,'#061826');
      for (const f of [.23,.82]) stroke([mix(outer[i],base[i],f),mix(outer[j],base[j],f)],silver,1.2,false);
    }
    polygon(outer,gradient(outer[0],outer[4],['#4f718b','#152d44','#44718c','#0f2b42','#3d637d']));
    polygon(outer,fabric);
    stroke(outer,'#071224',4);
    stroke(outer,silver,1.8);
    stroke(rim(.429,1),silver,1);
    stroke(rim(.113,1),'#06172a',3.8);
    stroke(rim(.113,1),silver,1.7);
    const rail=rim(.27,1);
    for (let i=0;i<8;i++) {
      const j=(i+1)%8;
      stroke([inner[i],outer[i]],'#091425ba');
      for (const t of i%2 ? [.22,.78] : [.046,.954]) {
        const [px,py]=mix(rail[i],rail[j],t);
        ctx.beginPath();
        ctx.arc(px,py,.071*scale,0,Math.PI*2);
        ctx.fillStyle=gradient([px-2,py-2],[px+2,py+2],['#efffff','#8bbacf','#244357']);
        ctx.fill();
        ctx.strokeStyle='#071627';
        ctx.lineWidth=1;
        ctx.stroke();
      }
    }
    // Inside walls and the felt floor. Draw the front rail last.
    polygon(inner,'#071322');
    ctx.save();
    path(inner);
    ctx.clip();
    for (let i=0;i<8;i++) {
      const j=(i+1)%8;
      polygon([inner[i],inner[j],bed[j],bed[i]],
        gradient(inner[i],bed[i],['#0d2236','#24465c','#112439','#030f1c']));
    }
    polygon(bed,'#081c32');
    path(bed);
    ctx.clip();
    halo(ctx,project(-.26*x,.35*y),1.21*x*scale,1.33*y*scale,'#26536ebf');
    halo(ctx,project(.57*x,-.29*y),.86*x*scale,1.13*y*scale,'#1945619c');
    polygon(bed,fabric);
    snowflake();
    for (let i=0;i<26;i++) stroke(bed,'#0404180e',scale*(.06+i*.054));
    stroke(rim(-.27),accent+'7a',1.1);
    ctx.setLineDash([.079*scale,.066*scale]);
    stroke(rim(-.165),accent+'a6',1.25);
    ctx.restore();
    stroke(inner,'#081729',2);
    stroke(rim(.021,1),silver,1.2);
    // Diamond-shaped mounts on the four chamfered rails.
    for (const i of [1,3,5,7]) {
      const [px,py]=mix(rail[i],rail[(i+1)%8],.5);
      const unit=scale*.17;
      const diamond=[[px,py-unit],[px+unit,py],[px,py+unit],[px-unit,py]];
      polygon(diamond,gradient(diamond[0],diamond[2],['#edffff','#80a9c3',accent]));
      stroke(diamond,'#030f24',1.3);
      polygon(diamond.map(p=>mix(p,[px,py],.24)),accent);
      halo(ctx,[px,py],unit*2.6,unit*2.6,accent+'68');
      halo(ctx,[px-unit*.15,py-unit*.19],unit*.57,unit*.53,'#ffffff');
    }
  }

  function setScale(value) {
    scale=value;
    camera.fov=2*Math.atan(h/(2*scale*distance))*180/Math.PI;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  function redraw() {
    // Keep the raised corners on screen even at the steepest diagonal.
    setScale(Math.min(w/(2*x+3),h/(2*y+2.5)));
    let fit=1;
    for (const [px,py] of [...rim(.52,1),...rim(.52,-.48)]) {
      fit=Math.max(fit,Math.abs(2*px/w-1)/.97,Math.abs(2*py/h-1)/.96);
    }
    if (fit>1) setScale(scale/fit);
    ctx.clearRect(0,0,w,h);
    paint();
  }
  function resize(width,height,ratio) {
    w=width;
    h=height;
    for (const c of [ctx,light]) {
      c.canvas.width=Math.round(w*ratio);
      c.canvas.height=Math.round(h*ratio);
      c.scale(ratio,ratio);
    }
    redraw();
  }
  function setTilt(dx,dy) {
    // Keep the tray fixed in simulation coordinates. Transform world up and
    // the camera together into that frame. Positive screen Y points toward us.
    up.set(-dx*.32,dy*.32,1).normalize();
    toTray.setFromUnitVectors(vertical,up);
    toWorld.copy(toTray).invert();
    camera.quaternion.copy(toTray).multiply(home);
    camera.position.set(0,0,distance).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld();
    redraw();
  }
  // Project every corner along the key light and trace the convex silhouette.
  // The soft penumbra widens as the die moves away from the felt.
  function cast(mesh,transmission) {
    const {position,quaternion}=mesh;
    const r=mesh.scale.x;
    const corners=mesh.geometry.userData.points.map(p=>{
      const q=p.clone().applyQuaternion(quaternion).multiplyScalar(r).add(position);
      return project(q.x+(q.x+5)*q.z*.063,q.y+(q.y-4)*q.z*.063);
    }).sort((a,b)=>a[0]-b[0]);
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    function chain(points) {
      const result=[];
      for (const p of points) {
        while (result.length>=2 && turn(result.at(-2),result.at(-1),p)<=0) result.pop();
        result.push(p);
      }
      result.pop();
      return result;
    }
    const outline=chain(corners).concat(chain(corners.reverse()));
    path(outline,light);
    light.lineJoin='round';
    light.strokeStyle=light.fillStyle='#020118';
    const strength=light.globalAlpha*(1-transmission*.77);
    const feather=Math.max(1,scale*position.z*.22);
    light.globalAlpha=strength*.44;
    light.fill();
    light.globalAlpha=strength*.09;
    for (let i=1;i<=5;i++) {
      light.lineWidth=feather*i*.43;
      light.stroke();
    }
    light.globalAlpha=1;
  }
  function shade(pieces,finish) {
    light.clearRect(0,0,w,h);
    light.save();
    path(rim(0,1),light);
    light.clip();
    path(rim(0),light);
    light.clip();
    for (const mesh of pieces) {
      const {x,y,z}=mesh.position;
      const r=mesh.scale.x, size=r*scale;
      const elevation=z/r;
      light.globalAlpha=Math.min(1,1.06/elevation);
      if (size>15) cast(mesh,finish.transmission);
      light.globalAlpha=Math.min(1,1.03/(elevation*elevation));
      halo(light,project(x,y),size*1.23,size*1.09,'#03010fe0');
      if (finish.transmission) {
        light.globalCompositeOperation='lighter';
        light.globalAlpha*=finish.transmission*.65;
        halo(light,project(x+.18*r,y-.27*r),size*1.14,size*.86,'#'+finish.colors[1]);
        light.globalCompositeOperation='source-over';
      }
    }
    light.restore();
  }
  return { camera, up, toTray, toWorld, setTilt, setAccent, resize, shade };
}
