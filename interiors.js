// A single atlas of clear inclusions, viewed through the engraved faces. Both
// renderers use the same liquid and glints; neither affects the physical roll.
function createInteriors() {
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.flipY=false;
  texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;
  const tau=2*Math.PI;
  const view=new THREE.Quaternion(), point=new THREE.Vector3();
  const eye=new THREE.Vector3(), normal=new THREE.Vector3();
  const right=new THREE.Vector3(), up=new THREE.Vector3();
  const stars=Array.from({length:30},(_,i)=>{
    const z=1-2*(i+.5)/30, r=Math.sqrt(1-z*z)*(.56+.31*Math.sin(i*17));
    return new THREE.Vector3(r*Math.cos(i*2.4),r*Math.sin(i*2.4),z*.66);
  });
  let time=0;

  function init(mesh,i) {
    mesh.userData.cell=new THREE.Vector3();
    mesh.userData.fluid={ tilt:new THREE.Vector2(), speed:new THREE.Vector2(),
      velocity:new THREE.Vector3(), phase:i*2.4, wave:0 };
  }
  function settle(mesh) {
    const f=mesh.userData.fluid;
    f.tilt.setScalar(0);
    f.speed.setScalar(0);
    f.velocity.setScalar(0);
    f.wave=0;
  }
  // Liquid slopes are relative to world up, independent of the rotating shell.
  function advance(mesh,dt,body,toWorld) {
    const f=mesh.userData.fluid;
    if (body) {
      point.copy(body.v).applyQuaternion(toWorld);
      const dx=point.x-f.velocity.x, dy=point.y-f.velocity.y;
      const impact=Math.max(0,point.z-f.velocity.z);
      f.velocity.copy(point);
      point.copy(body.spin).applyQuaternion(toWorld);
      f.speed.x+=1.45*dx+point.y*dt*4;
      f.speed.y+=1.45*dy-point.x*dt*4;
      f.wave=Math.min(1,f.wave+impact*.065+Math.hypot(dx,dy)*.04);
    }
    f.speed.addScaledVector(f.tilt,-115*dt).multiplyScalar(1-7.5*dt);
    f.tilt.addScaledVector(f.speed,dt).clampLength(0,1.15);
    f.wave*=Math.exp(-4*dt);
    f.phase+=dt*(2.1+f.wave*7);
  }
  function rock(mesh,dx,dy) {
    const f=mesh.userData.fluid;
    f.tilt.x+=dx*.55;
    f.tilt.y+=dy*.55;
    f.wave=Math.min(1,f.wave+Math.hypot(dx,dy)*.85);
  }
  function core(mesh,camera,colors,r,toTray) {
    const f=mesh.userData.fluid;
    normal.set(f.tilt.x,f.tilt.y,1).normalize();
    if (toTray) normal.applyQuaternion(toTray);
    normal.applyQuaternion(view);
    // Use this die's sightline, including perspective near the edges of the tray.
    eye.subVectors(camera.position,mesh.position).applyQuaternion(view);
    const perspective=camera.isPerspectiveCamera ? mesh.scale.x*r/eye.z : 0;
    if (perspective) eye.normalize();
    else eye.set(0,0,1);
    right.crossVectors(normal,eye);
    const sine=right.length(), cosine=normal.dot(eye);
    if (sine<1e-6) right.set(0,1,0).cross(eye);
    right.normalize();
    up.crossVectors(eye,right);
    ctx.save();
    ctx.scale(r,r);
    const sx=eye.x/eye.z, sy=eye.y/eye.z;
    ctx.transform(right.x-sx*right.z,sy*right.z-right.y,
      sx*up.z-up.x,up.y-sy*up.z,0,0);
    ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.clip();
    const glass=ctx.createRadialGradient(-.15,-.25,.06,0,0,1);
    glass.addColorStop(0,colors[3]+'aa');
    glass.addColorStop(.77,'#0a1635ac');
    glass.addColorStop(.96,colors[1]+'a0');
    glass.addColorStop(1,colors[0]+'ce');
    ctx.fillStyle=glass;ctx.fillRect(-1,-1,2,2);

    // A half-filled spherical core. The lower hemisphere is visible through
    // the side, and the circular free surface projects to a foreshortened disk.
    const deep=ctx.createLinearGradient(0,0,0,1);
    deep.addColorStop(0,colors[1]);
    deep.addColorStop(.68,colors[2]);
    deep.addColorStop(.94,colors[3]);
    deep.addColorStop(1,colors[1]);
    ctx.fillStyle=deep;ctx.fillRect(-1,0,2,1);
    ctx.beginPath();
    for (let i=0;i<80;i++) {
      const a=i*tau/80;
      const wave=f.wave*.095*Math.sin(3*a-f.phase)*Math.sin(a);
      const radius=Math.sqrt(1-wave*wave);
      const x=radius*Math.cos(a), d=radius*Math.sin(a);
      const y=d*cosine-wave*sine, z=d*sine+wave*cosine;
      const k=1/(1-perspective*(right.z*x-up.z*y+eye.z*z));
      ctx.lineTo(x*k,y*k);
    }
    ctx.closePath();
    const pool=ctx.createRadialGradient(-.22,.22,.07,0,0,1);
    pool.addColorStop(0,colors[3]);
    pool.addColorStop(.45,colors[2]);
    pool.addColorStop(.83,colors[1]);
    pool.addColorStop(1,colors[0]);
    ctx.fillStyle=pool;ctx.fill();
    ctx.strokeStyle=colors[0];ctx.lineWidth=.036;ctx.stroke();
    ctx.strokeStyle='#ffffffc9';ctx.lineWidth=.012;ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.scale(1,cosine);
    const glint=ctx.createLinearGradient(-.6,-.75,.18,.74);
    glint.addColorStop(0,colors[0]+'ac');
    glint.addColorStop(.35,colors[1]+'08');
    glint.addColorStop(.69,colors[0]+'56');
    glint.addColorStop(1,colors[0]+'00');
    ctx.fillStyle=glint;ctx.fillRect(-1,-1,2,2);
    for(let i=0;i<14;i++) {
      const a=i*2.4+.08*Math.sin(f.phase+i), d=.3+.58*((i*.317)%1);
      const x=d*Math.cos(a), y=d*Math.sin(a);
      const size=.017+.036*(i%4)/3;
      ctx.beginPath();ctx.arc(x,y,size,0,tau);
      ctx.strokeStyle=colors[0]+'ba';ctx.lineWidth=.012;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,size,3.5,4.9);
      ctx.strokeStyle='#ffffffdf';ctx.lineWidth=.017;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(0,0,.91,3.65,4.51);
    ctx.lineWidth=.041;ctx.strokeStyle='#ffffffad';ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  function sparkle(mesh,finish,seed,size) {
    const count=size<90 ? 10 : stars.length;
    // Particles are distributed in three dimensions, so they separate in
    // parallax as the die turns. The angle to the light controls each flash.
    for(let i=0;i<count;i++) {
      const t=seed+i*3.71+time*(2.5+i%4);
      point.copy(stars[i]).applyQuaternion(mesh.quaternion).applyQuaternion(view);
      const flash=.5+.5*Math.sin(t+point.z*7);
      const r=(.012+.012*point.z+.013*flash)*(size<90?1.55:1);
      ctx.globalAlpha=.35+flash*.65;
      ctx.fillStyle=finish.spark;
      ctx.beginPath();ctx.arc(point.x,-point.y,r,0,tau);ctx.fill();
      if(flash<.79 || size<90) continue;
      ctx.save();
      ctx.translate(point.x,-point.y);
      ctx.rotate(.15+point.z*.63);
      const length=r*(2.6+12*(flash-.79));
      const glow=ctx.createRadialGradient(0,0,0,0,0,length);
      glow.addColorStop(0,finish.spark);glow.addColorStop(1,finish.spark+'00');
      ctx.fillStyle=glow;ctx.fillRect(-length,-length,2*length,2*length);
      ctx.beginPath();
      for(let j=0;j<8;j++){
        const radius=j%2 ? r*.66 : length;
        ctx.lineTo(radius*Math.cos(j*tau/8),radius*Math.sin(j*tau/8));
      }
      ctx.fillStyle='white';ctx.fill();ctx.restore();
    }
    ctx.globalAlpha=1;
  }
  function paint(pieces,finish,camera,toTray) {
    if(!finish.spark || !pieces.length) return;
    const side=Math.ceil(Math.sqrt(pieces.length));
    const size=Math.min(256,Math.floor(768/side));
    if(canvas.width!==side*size || canvas.height!==side*size) {
      canvas.width=canvas.height=side*size;
      texture.dispose();
    }
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    view.copy(camera.quaternion).invert();
    pieces.forEach((mesh,i)=>{
      const x=i%side, y=Math.floor(i/side);
      mesh.userData.cell.set((x+.5)/side,(y+.5)/side,.42/side);
      ctx.setTransform(size*.42,0,0,size*.42,(x+.5)*size,(y+.5)*size);
      if(finish.liquid) {
        const sides=mesh.geometry.userData.faces.length;
        core(mesh,camera,finish.liquid,sides===4?.48:sides===6?.61:.76,toTray);
      }
      sparkle(mesh,finish,i*13,size);
    });
    texture.needsUpdate=true;
  }
  return { init, paint, advance, settle, rock, texture, tick:dt=>{time+=dt;} };
}
