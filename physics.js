// Fixed-step rigid bodies. Internally the unit of length is one die radius:
// a large batch gets the same rolling resistance and contact tolerances as a d20.
const DicePhysics = (() => {
  const { Vector3: V, Quaternion: Q } = THREE;
  const tray = { x:9.5, y:6.25, cut:2.15 };
  const dt = 1/150;
  const down = new V(0,0,-1);
  const floor = new V(0,0,1);
  const randomBytes = new Uint32Array(512);
  let index = randomBytes.length;
  function random() {
    if (index===randomBytes.length) {
      crypto.getRandomValues(randomBytes);
      index=0;
    }
    return randomBytes[index++]/4294967296;
  }

  function layout(count) {
    let columns=1, size=0;
    for (let c=1; c<=count; c++) {
      const candidate = Math.min(2*tray.x/c, 2*tray.y/Math.ceil(count/c));
      if (candidate>size) { size=candidate; columns=c; }
    }
    const rows = Math.ceil(count/columns);
    // Keep large batches near the center too, leaving the outer felt for the roll.
    const scale = Math.min(count===1 ? 2.05 : count===2 ? 1.76 : 1.46, size*.235);
    const slots = Array.from({length:count},(_,i) => {
      const row = Math.floor(i/columns);
      const cells = Math.min(columns,count-row*columns);
      return new V((i%columns-(cells-1)/2)*2.52, ((rows-1)/2-row)*2.5 + (count===2 ? (i ? -.28 : .28) : 0),0);
    });
    return { scale, slots };
  }

  function hull(points,faces,bevel) {
    const edges=[];
    for (const { corners } of faces) {
      corners.forEach((p,i) => {
        const edge = p.clone().sub(corners[(i+1)%corners.length]).normalize();
        if (!edges.some(e => Math.abs(e.dot(edge))>.999999)) edges.push(edge);
      });
    }
    return { points, faces, edges, bevel };
  }
  function body(shape,slot) {
    return {
      shape, pos:slot.clone(), q:new Q(), v:new V(), spin:new V(),
      vertices:shape.points.map(() => new V()),
      normals:shape.faces.map(() => new V()),
      edges:shape.edges.map(() => new V()),
      inertia:({4:7.5,6:4.5,8:5,10:3.8,12:3.15,20:3.3})[shape.faces.length],
      quiet:0, age:0, asleep:false, grounded:false
    };
  }
  function transform(b) {
    b.vertices.forEach((v,i) => v.copy(b.shape.points[i]).applyQuaternion(b.q));
    b.normals.forEach((v,i) => v.copy(b.shape.faces[i].n).applyQuaternion(b.q));
    b.edges.forEach((v,i) => v.copy(b.shape.edges[i]).applyQuaternion(b.q));
  }
  function bottom(b) {
    let i=0;
    for (let j=1;j<b.normals.length;j++) if (b.normals[j].z<b.normals[i].z) i=j;
    return i;
  }
  function value(b) {
    // A tetrahedron is read at its highest vertex, opposite its supporting face.
    if (b.normals.length===4) return b.shape.faces[bottom(b)].value;
    let i=0;
    for (let j=1;j<b.normals.length;j++) if (b.normals[j].z>b.normals[i].z) i=j;
    return b.shape.faces[i].value;
  }
  function settle(b) {
    // Remove only the tiny residual tilt left by the solver's contact tolerance.
    b.q.premultiply(new Q().setFromUnitVectors(b.normals[bottom(b)],down)).normalize();
    transform(b);
    b.pos.z = b.shape.bevel-Math.min(...b.vertices.map(v=>v.z));
    b.v.setScalar(0);
    b.spin.setScalar(0);
    b.asleep=true;
  }

  const va = new V(), vb = new V(), torque = new V(), normal = new V(), axis = new V();
  function relativeVelocity(c) {
    va.crossVectors(c.a.spin,c.ra).add(c.a.v);
    if (c.b) va.sub(vb.crossVectors(c.b.spin,c.rb).add(c.b.v));
    return va;
  }
  function effectiveMass(c,dir) {
    let k = 1 + c.a.inertia*torque.crossVectors(c.ra,dir).lengthSq();
    if (c.b) k += 1 + c.b.inertia*torque.crossVectors(c.rb,dir).lengthSq();
    return 1/k;
  }
  function impulse(c,dir,j) {
    c.a.v.addScaledVector(dir,j);
    c.a.spin.addScaledVector(torque.crossVectors(c.ra,dir),j*c.a.inertia);
    if (c.b) {
      c.b.v.addScaledVector(dir,-j);
      c.b.spin.addScaledVector(torque.crossVectors(c.rb,dir),-j*c.b.inertia);
    }
  }
  function solve(c) {
    const speed = relativeVelocity(c).dot(c.n);
    const change = Math.max(-c.push,(c.target-speed)*c.mass);
    c.push += change;
    impulse(c,c.n,change);
    // Coulomb friction acts at the contact, coupling sliding and tumbling.
    const tangent = relativeVelocity(c);
    tangent.addScaledVector(c.n,-tangent.dot(c.n));
    const slip = tangent.length();
    if (slip<1e-7) return;
    tangent.divideScalar(slip);
    const next = vb.copy(c.friction).addScaledVector(tangent,-slip*effectiveMass(c,tangent));
    next.clampLength(0,c.mu*c.push);
    const delta = va.subVectors(next,c.friction);
    impulse(c,delta,1);
    c.friction.copy(next);
  }

  // Separating-axis test on the actual convex solids, including edge/edge hits.
  const offset = new V();
  function collision(a,b,add) {
    offset.subVectors(a.pos,b.pos);
    if (offset.lengthSq()>4.75) return;
    let depth = Infinity;
    function test(dir) {
      const separation = offset.dot(dir);
      const sign = separation<0 ? -1 : 1;
      let lo=Infinity, hi=-Infinity;
      for (const p of a.vertices) lo=Math.min(lo,sign*p.dot(dir));
      for (const p of b.vertices) hi=Math.max(hi,sign*p.dot(dir));
      const overlap = hi-lo-Math.abs(separation)+a.shape.bevel+b.shape.bevel;
      if (overlap<=0) return false;
      if (overlap<depth) {
        depth=overlap;
        normal.copy(dir).multiplyScalar(sign);
      }
      return true;
    }
    for (const n of a.normals) if (!test(n)) return;
    for (const n of b.normals) if (!test(n)) return;
    for (const e of a.edges) {
      for (const f of b.edges) {
        axis.crossVectors(e,f);
        if (axis.lengthSq()>1e-8 && !test(axis.normalize())) return;
      }
    }
    // Use the smaller support feature for a vertex/face contact.
    function support(body,sign) {
      let d=-Infinity, count=0;
      const p=new V();
      for (const v of body.vertices) d=Math.max(d,sign*v.dot(normal));
      for (const v of body.vertices) {
        if (sign*v.dot(normal)>d-.005) { p.add(v); count++; }
      }
      p.divideScalar(count).add(body.pos).addScaledVector(normal,sign*body.shape.bevel);
      return {p,count};
    }
    const one=support(a,-1), two=support(b,1);
    const point = one.count<two.count ? one.p : two.count<one.count ? two.p : one.p.lerp(two.p,.5);
    add(a,b,normal.clone(),point.clone().sub(a.pos),point.sub(b.pos),depth);
  }

  function create(shapes,up=floor) {
    const count=shapes.length;
    const {scale,slots}=layout(count);
    const walls = [{ n:floor, distance:0 }];
    // A padded sill keeps even the smallest dice visible above the near lip.
    const sill=.33;
    for (const sign of [-1,1]) {
      walls.push({ n:new V(sign,0,0), distance:tray.x/scale },
        { n:new V(0,sign,0), distance:(tray.y-(sign>0 ? sill : 0))/scale });
      for (const other of [-1,1]) {
        walls.push({ n:new V(sign,other,0).normalize(), distance:(tray.x+tray.y-tray.cut-(other>0 ? sill : 0))/Math.SQRT2/scale });
      }
    }
    const bodies = slots.map((p,i)=>body(shapes[i],p));
    let time=0, impact=0;
    const contacts=[];
    function contact(a,b,n,ra,rb,depth) {
      const c = { a,b,n,ra,rb,push:0,friction:new V(),mu:n===floor ? .49 : .28 };
      const closing = -relativeVelocity(c).dot(n);
      if (closing>.45 || depth>.025) {
        a.asleep=false;
        if (b) b.asleep=false;
      }
      if (a.asleep || b?.asleep) return;
      impact=Math.max(impact,closing);
      const bounce = closing>1.25 ? closing*(n===floor ? .31 : .49) : 0;
      c.target = Math.max(bounce,Math.min(2,Math.max(0,depth-.002)*.18/dt));
      c.mass = effectiveMass(c,n);
      contacts.push(c);
    }
    function throwDice() {
      const direction = random()*2*Math.PI;
      for (const b of bodies) {
        // Uniform random rotation (Shoemake), then a throw with independent spin.
        const u=random(), a=random()*2*Math.PI, t=random()*2*Math.PI;
        const r=Math.sqrt(1-u), s=Math.sqrt(u);
        b.q.set(r*Math.sin(a),r*Math.cos(a),s*Math.sin(t),s*Math.cos(t));
        b.pos.z=2.45+.75*random();
        const heading=direction+(random()-.5)*2.6;
        // A softer lateral toss offsets the extra time in the air.
        const speed=3.4+2.6*random();
        b.v.set(speed*Math.cos(heading),speed*Math.sin(heading),random()*2);
        b.spin.set(random()-.5,random()-.5,random()-.5).setLength(9+random()*9);
        transform(b);
      }
    }
    // An edge-balanced die or one propped against a rail gets a small impulse
    // toward the nearest clear area. Never select a value on a rethrow.
    function freeSpot(b) {
      const p=b.pos.clone();
      function clear() {
        for (let i=1;i<walls.length;i++) if (walls[i].n.dot(p)+walls[i].distance<1.08) return false;
        return bodies.every(o=>o===b || (o.pos.x-p.x)**2+(o.pos.y-p.y)**2>2.16**2);
      }
      if (clear()) return p;
      for (let j=1;j<50;j++) {
        const radius=j*.32;
        for (let i=0;i<j*8;i++) {
          const angle=i*Math.PI/(4*j);
          p.set(b.pos.x+radius*Math.cos(angle),b.pos.y+radius*Math.sin(angle),b.pos.z);
          if (clear()) return p;
        }
      }
      return b.pos.clone();
    }
    function step() {
      time+=dt;
      impact=0;
      contacts.length=0;
      for (const b of bodies) {
        if (b.asleep) continue;
        b.age+=dt;
        b.grounded=false;
        // Gravity follows the tray's inclination; contacts stay tray-local.
        b.v.addScaledVector(up,-42*dt);
        b.v.multiplyScalar(.998);
        b.spin.multiplyScalar(.997);
        b.pos.addScaledVector(b.v,dt);
        const turn=b.spin.length()*dt;
        if (turn>0) b.q.premultiply(new Q().setFromAxisAngle(axis.copy(b.spin).normalize(),turn)).normalize();
        transform(b);
        for (const {n,distance} of walls) {
          const gap = n.dot(b.pos)+distance-b.shape.bevel;
          if (gap>1.01) continue;
          for (const p of b.vertices) {
            const depth = -p.dot(n)-gap;
            if (depth<0) continue;
            if (n===floor) b.grounded=true;
            contact(b,null,n,p.clone().addScaledVector(n,-b.shape.bevel),null,depth);
          }
        }
      }
      for (let i=0; i<count; i++) {
        for (let j=i+1; j<count; j++) {
          if (!bodies[i].asleep || !bodies[j].asleep) collision(bodies[i],bodies[j],contact);
        }
      }
      for (let pass=0; pass<7; pass++) for (const c of contacts) solve(c);
      for (const b of bodies) {
        if (b.asleep) continue;
        if (b.grounded) {
          b.spin.multiplyScalar(.968);
          b.v.x*=.986;
          b.v.y*=.986;
        }
        const flat = b.normals[bottom(b)].z<-.9996;
        const still = b.spin.lengthSq()+b.v.lengthSq()<.09;
        b.quiet = still ? b.quiet+dt : 0;
        if (flat && b.grounded && (b.quiet>.07 || time>2.6)) settle(b);
        else if (time>=4.5) {
          // Bound pathological stacks; rest on the nearest supporting plane.
          b.pos.copy(freeSpot(b));
          settle(b);
        } else if (b.quiet>.17 || b.age>2.15) {
          b.v.subVectors(freeSpot(b),b.pos).multiplyScalar(4).clampLength(0,5);
          b.v.z=2.7;
          b.spin.crossVectors(b.normals[bottom(b)],down).multiplyScalar(4.5);
          b.quiet=0;
          b.age=0;
        }
      }
      return impact;
    }
    return { bodies,scale,throwDice,step, done:()=>bodies.every(b=>b.asleep) };
  }
  return { create, dt, layout, tray, hull, value };
})();
