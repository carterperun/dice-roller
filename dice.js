const Dice = (() => {
  const { Vector3: V, Quaternion: Q, Matrix4, Euler, BufferGeometry, Float32BufferAttribute } = THREE;
  const finishes = DiceFinishes.list;
  const tau = 2 * Math.PI;
  const average = points => points.reduce((sum,p) => sum.add(p), new V()).divideScalar(points.length);
  const rotation = (x,y,z) => new Q().setFromEuler(new Euler(x,y,z,'ZYX'));

  // The d10 is a pentagonal trapezohedron. The offset makes each kite planar.
  function vertices(sides) {
    const points = [];
    const phi = (1+Math.sqrt(5))/2;
    if (sides === 10) {
      const c = Math.cos(Math.PI/5), z = (1-c)/(1+c);
      points.push(new V(0,0,1), new V(0,0,-1));
      for (let i=0; i<10; i++) {
        const a = i*tau/10;
        points.push(new V(Math.cos(a), Math.sin(a), i%2 ? -z : z));
      }
      return points;
    }
    for (const x of [-1,1]) {
      if (sides === 8) points.push(new V(x,0,0), new V(0,x,0), new V(0,0,x));
      for (const y of [-1,1]) {
        if (sides === 4) points.push(new V(x,y,x*y));
        if (sides === 6 || sides === 12) points.push(new V(x,y,1),new V(x,y,-1));
        if (sides === 12 || sides === 20) {
          const a = sides === 12 ? x/phi : x, b = y*phi;
          points.push(new V(0,a,b), new V(a,b,0), new V(b,0,a));
        }
      }
    }
    return points.map(p => p.normalize());
  }

  // Find the supporting planes once, merging coplanar triangles into single faces.
  function facesOf(points, sides) {
    const faces = [];
    for (let i=0; i<points.length; i++) {
      for (let j=i+1; j<points.length; j++) {
        for (let k=j+1; k<points.length; k++) {
          const p = points[i];
          const n = points[j].clone().sub(p).cross(points[k].clone().sub(p)).normalize();
          if (n.dot(p)<0) n.negate();
          if (n.lengthSq()<.99 || faces.some(f => f.n.dot(n)>.99999)) continue;
          const distance = q => n.dot(q)-n.dot(p);
          if (points.some(q => distance(q)>.00001)) continue;
          const corners = points.filter(q => Math.abs(distance(q))<.00001);
          const center = average(corners);
          const up = corners[0].clone().sub(center).normalize();
          if (sides === 6) up.applyAxisAngle(n, Math.PI/4);
          const right = up.clone().cross(n);
          const angle = q => Math.atan2(up.dot(q),right.dot(q));
          corners.sort((a,b) => angle(a)-angle(b));
          const basis = new Matrix4().makeBasis(right, up, n);
          const rotation = new Q().setFromRotationMatrix(basis).invert();
          faces.push({ n, corners, center, right, up, rotation });
        }
      }
    }
    let value = 1;
    for (const face of faces) {
      if (face.value) continue;
      face.value = value++;
      const opposite = faces.find(f => f.n.dot(face.n)<-.99999);
      if (opposite) opposite.value = sides+1-face.value;
    }
    return faces;
  }

  // The WebGL atlas stores numerals, inlays and outlines in R, G and B.
  // Canvas draws the same lettering directly in the finish's colors.
  function engrave(ctx, polygon, label, sides, finish) {
    const ink = finish && '#'+finish.colors[3];
    function numeral(text) {
      ctx.lineWidth = 9;
      ctx.strokeStyle = !finish ? '#0000ff' : finish.darkInk ? '#e4faffde' : '#10102be6';
      ctx.strokeText(text,0,0);
      ctx.fillStyle = ink || '#ff0000';
      ctx.fillText(text,0,0);
    }
    const path = scale => {
      ctx.beginPath();
      for (const [x,y] of polygon) ctx.lineTo(scale*x,scale*y);
      ctx.closePath();
    };
    path(.916);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink ? `${ink}aa` : '#00b800';
    ctx.lineWidth = .006;
    ctx.stroke();
    ctx.fillStyle = ink || '#00ec00';
    for (const [x,y] of polygon) {
      ctx.save();
      ctx.rotate(Math.atan2(y,x));
      const r = Math.hypot(x,y);
      ctx.beginPath();
      ctx.moveTo(r*.895,0);
      ctx.lineTo(r*.822,.011);
      ctx.lineTo(r*.742,0);
      ctx.lineTo(r*.822,-.011);
      ctx.fill();
      ctx.restore();
    }
    const tri = polygon.length === 3;
    if (sides===4) {
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      polygon.forEach(([x,y],i) => {
        ctx.save();
        ctx.translate(x*.478,y*.478);
        ctx.rotate(Math.atan2(y,x)+Math.PI/2);
        ctx.scale(.0024,.0024);
        ctx.font='bold 100px Georgia, serif';
        numeral(label[i]);
        ctx.restore();
      });
      return;
    }
    const area = polygon.reduce((s,[x,y],i) => {
      const [a,b] = polygon[(i+1)%polygon.length];
      return s+x*b-y*a;
    },0);
    const extent = Math.sqrt(Math.abs(area)*.5);
    ctx.font = 'bold 100px Georgia, "Times New Roman", serif';
    const metrics = ctx.measureText(label);
    const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const maxHeight = extent*(tri ? .434 : .51);
    const maxWidth = extent*(tri ? .665 : .686);
    const sy = Math.min(maxHeight/height, maxWidth/metrics.width*1.21);
    ctx.save();
    ctx.translate(0, sides===10 ? .012 : tri ? .009 : 0);
    ctx.scale(Math.min(sy, maxWidth/metrics.width),sy);
    ctx.translate(-metrics.width/2, height/2 - metrics.actualBoundingBoxDescent);
    numeral(label);
    if (label === '6' || label === '9') ctx.fillRect(7,6,metrics.width-14,4);
    ctx.restore();
  }

  function shape(kind) {
    const sides = Number(kind) || 10;
    const points = vertices(sides);
    const faces = facesOf(points,sides);
    const atlas = document.createElement('canvas');
    const tile = 320, columns = Math.ceil(Math.sqrt(sides)), rows = Math.ceil(sides/columns);
    atlas.width = tile * columns;
    atlas.height = tile * rows;
    const ctx = atlas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0,atlas.width,atlas.height);
    const positions = [], normals = [], uvs = [], rotations = {};
    const bevel = sides === 6 ? .076 : .041;
    const emit = (p, n, uv=[0,0]) => {
      positions.push(p.x + n.x*bevel, p.y + n.y*bevel, p.z + n.z*bevel);
      normals.push(n.x,n.y,n.z);
      uvs.push(...uv);
    };
    const edges = new Map();
    faces.forEach(({ n,corners,center,up,right,value,rotation }, i) => {
      const col = i%columns, row = Math.floor(i/columns);
      const coords = corners.map(p => {
        const d = p.clone().sub(center);
        return [d.dot(right),-d.dot(up)];
      });
      const size = Math.max(...coords.flat().map(Math.abs)) * 2.13;
      const polygon = coords.map(([x,y]) => [x/size,y/size]);
      const uv = polygon.map(([x,y]) => [(col+.5+x)/columns,(row+.5+y)/rows]);
      const digit = kind === 'tens' || kind === 'ones' ? value%10 : value;
      rotations[digit] = rotation;
      ctx.save();
      ctx.translate((col+.5)*tile,(row+.5)*tile);
      ctx.scale(tile,tile);
      const label = sides===4 ? corners.map(p=>faces.find(f=>!f.corners.includes(p)).value)
        : kind === 'tens' ? `${digit}0` : String(digit);
      engrave(ctx,polygon,label,sides);
      Object.assign(faces[i], { label, polygon, size });
      ctx.restore();
      for (let j=1; j<corners.length-1; j++) {
        for (const k of [0,j,j+1]) emit(corners[k],n,uv[k]);
      }
      corners.forEach((p, index) => {
        const q = corners[(index+1)%corners.length];
        const other = edges.get(q)?.get(p);
        if (!other) {
          if (!edges.has(p)) edges.set(p,new Map());
          edges.get(p).set(q,n);
          return;
        }
        // Round the shared edge using three strips of the same reflective material.
        let a = n;
        for (let step=1; step<=3; step++) {
          const b = n.clone().lerp(other,step/3).normalize();
          emit(q,a); emit(p,a); emit(p,b);
          emit(p,b); emit(q,b); emit(q,a);
          for (const end of [p,q]) {
            emit(end,end.clone().normalize());
            emit(end, end===p ? b : a);
            emit(end, end===p ? a : b);
          }
          a = b;
        }
      });
    });
    const map = new THREE.CanvasTexture(atlas);
    map.flipY = false;
    map.anisotropy = 4;
    const geometry = new BufferGeometry();
    geometry.userData.faces = faces;
    geometry.userData.points = points;
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
    return { geometry, rotations, map, atlasGrid:new THREE.Vector2(columns,rows), hull:DicePhysics.hull(points,faces,bevel),
      texel: new THREE.Vector2(1/atlas.width,1/atlas.height) };
  }

  const vertexShader = `
    varying vec3 N, P, world, outward, lens;
    varying vec2 U;
    void main() {
      N = normalMatrix * normal;
      P = position;
      world = (modelMatrix * vec4(position,1.)).xyz;
      outward = mat3(modelMatrix)*normal;
      // Project onto the core's plane through the die center. Carry the
      // perspective divisor to the fragment so the core stays put as faces turn.
      vec3 center = modelViewMatrix[3].xyz;
      vec3 delta = mat3(modelViewMatrix)*position;
      float dz = projectionMatrix[2][3] == 0. ? 0. : -delta.z/center.z;
      lens = vec3((delta.xy+center.xy*dz)/length(modelViewMatrix[0].xyz),1.-dz);
      U = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`;

  // All patterns are sampled in die space, so they turn with the facets.
  const fragmentShader = `
    varying vec3 N, P, world, outward, lens;
    varying vec2 U;
    uniform sampler2D marks, grain, surface, inclusion;
    uniform vec2 texel, atlasGrid;
    uniform vec3 cell;
    uniform vec3 low, mid, high, ink;
    uniform float style, transmission;
    uniform bool darkInk;

    // Adjacent z slices are interleaved in R and G for seamless 3D noise.
    float noise(vec3 p) {
      vec3 cell = floor(p);
      vec3 f = smoothstep(0.,1.,fract(p));
      vec2 uv = cell.xy + vec2(37.,17.)*cell.z + f.xy + .5;
      vec2 values = texture2D(grain, uv/256.).rg;
      return mix(values.x,values.y,f.z);
    }
    float cloud(vec3 p) {
      mat3 m = mat3(0.,.8,.6, -.8,.36,-.48, -.6,-.48,.64) * 2.08;
      float v = .51*noise(p);
      p = m*p;
      v += .26*noise(p);
      p = m*p;
      v += .13*noise(p);
      p = m*p;
      v += .07*noise(p);
      return v + .03*noise(m*p);
    }
    void main() {
      vec3 n = normalize(N);
      vec3 p = P*2.25 + 78.;
      float f = cloud(p);
      float k = cloud(p*1.8+4.*f);
      float g = cloud(p*2.4 + vec3(f,k,f-k)*3.4);
      float vein = abs(g-.46);
      float body = .52*f+.25*g+.23*k;
      float shine = .0;
      if (style < .5) {
        body += .126*sin(f*22.+k*9.+g*3.);
        shine = .25*exp(-vein*42.)+.24*pow(k,3.);
      } else if (style < 1.5) {
        body = body*.93 + .08*sin(16.*f+g*3.);
        shine = .87*exp(-abs(k+.14*g-.56)*43.)+.3*exp(-vein*28.);
      } else if (style < 2.5) {
        body = .46+.31*f+.115*floor(6.*k-3.)+.18*(g-.5);
        shine = .43*exp(-vein*64.);
      } else if (style < 3.5) {
        float t = 33.*f+10.*k+6.*P.y;
        body += .098*cos(t);
        shine = .31*pow(abs(sin(t)),17.) + .35*exp(-vein*41.);
      } else if (style == 11.) {
        // Citrine: layers of golden quartz with fine, pale seams.
        float band = 5.*(P.y+.56*P.x)+12.*k+3.*g;
        body = .36+.37*f+.09*cos(band)+.12*(g-.5);
        shine = .42*exp(-abs(sin(band))*17.)+.28*exp(-vein*48.);
      } else if (style > 8.5) {
        body = .31+.20*sin(f*14.+g*4.)+.15*k;
        shine = .20*exp(-vein*38.);
      }
      vec3 stone = mix(low,mid,smoothstep(.22,.52,body));
      stone = mix(stone,high,smoothstep(.51,.86,body));
      stone += high * shine;
      if (style > 3.5 && style < 8.5) {
        // The same atlas coordinates that center the numeral also align the
        // cut, grain or fur. Offset the swatch so no two faces repeat.
        vec2 tile = U*atlasGrid;
        vec2 origin = fract(mat2(.63,.29,.34,.77)*floor(tile));
        stone = texture2D(surface,.69*fract(tile)+.31*origin).rgb;
        stone *= .80+.38*f;
      } else {
        float fleck = texture2D(grain, (P.xy+P.z*.81)*.43).b;
        stone += mix(high,ink,.32)*smoothstep(.85,.99,fleck)*(.4+.9*f);
      }

      // Warm overhead softbox, blue rim light and a grazing gold strip.
      vec3 normalW = normalize(outward);
      vec3 eye = normalize(cameraPosition-world);
      vec3 key = normalize(vec3(-5.,4.,9.)-world);
      vec3 fill = normalize(vec3(7.,3.5,4.)-world);
      vec3 reflected = reflect(-eye,normalW);
      float top = dot(normalW,key);
      float side = dot(normalW,fill);
      float rim = pow(1.-max(0.,n.z),2.);
      float spec = pow(max(0.,dot(reflected,key)),28.);
      float strip = pow(max(0.,dot(reflected,fill)),19.);
      float kicker = pow(max(0.,dot(reflected,normalize(vec3(-.8,-.5,.1)))),30.);
      vec3 light = vec3(.46,.44,.55) + vec3(.75,.69,.57)*max(top,0.)
        + vec3(.29,.42,.59)*max(side,0.) + max(n.z,0.)*.08;
      float polish = (style==5. || style==7.) ? .30 : 1.;
      // Preserve the blue snowflakes on faces nearest the key light.
      if (style==6.) light=min(light,vec3(1.02,1.05,1.10));
      stone = stone*light + high*(.08*max(n.y,0.)+.16*rim);
      stone += polish*(vec3(1.,.93,.82)*(spec*.41+kicker*.33)+vec3(.62,.82,1.)*strip*.53);
      stone += vec3(.78,.66,1.)*pow(1.-max(n.z,0.),5.)*.5;
      stone += high*transmission*(.16 + .48*rim + .14*abs(side));

      // Refract the moving core slightly at each facet, behind the inlay.
      vec4 inner = vec4(0.);
      if (cell.z > 0.) {
        vec2 sampleAt = (lens.xy/lens.z+.035*n.xy)*vec2(1.,-1.);
        inner = texture2D(inclusion,cell.xy+sampleAt*cell.z);
        stone = mix(stone,inner.rgb*(.72+.28*light),inner.a*.94);
      }
      vec3 mask = texture2D(marks,U).rgb;
      vec2 offset = texel*vec2(1.35,2.1);
      float lower = texture2D(marks,U+offset).r;
      float upper = texture2D(marks,U-offset).r;
      float front = smoothstep(.87,.99,normalW.z);
      vec3 foil = ink*(.70 + .13*top + .13*f + .30*front) + vec3(.15,.08,.015)*spec;
      vec3 trim = mix(vec3(1.,.81,.53),ink,.54);
      float trimEdge = max(texture2D(marks,U+texel).g,texture2D(marks,U-texel).g);
      stone = mix(stone,trim,max(trimEdge*.76*front,mask.g*(.57+.15*top+.63*front)));
      float outline = max(mask.b,max(upper,lower));
      stone=mix(stone,darkInk ? vec3(.86,.98,1.) : vec3(.04,.02,.11),.88*outline);
      stone = mix(stone,foil,mask.r);
      stone += high*max(upper-mask.r,0.)*.25;
      if (U.x == 0.) {
        float edge = .28 + pow(max(0.,top),4.)*.48 + .23*max(0.,side);
        stone = mix(stone,high,edge*.54);
        stone += vec3(.88,.84,.98)*(spec*.64+strip*.32+pow(max(0.,top),18.)*.61);
      }
      // Transmit the lit velvet through the resin, keeping the metal opaque.
      float clear = transmission * (1.-.85*rim) * (1.-.49*shine) * (.97-.29*f);
      float metal = max(max(mask.r,mask.g),outline);
      float opacity = U.x==0. ? .96 : 1.-clear*(1.-metal)*(1.-inner.a);
      gl_FragColor = vec4(stone,opacity);
    }`;

  // If WebGL is disabled, project the same convex faces and Three.js rotations
  // onto a 2D canvas. Backface culling is sufficient for each convex die.
  function canvasRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    let ratio = 1;
    function render(scene,camera) {
      const project = p => {
        p.project(camera);
        return new V((1+p.x)*canvas.width/2,(1-p.y)*canvas.height/2);
      };
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const sorted = scene.children.slice().sort((a,b)=>camera.position.distanceToSquared(b.position)-camera.position.distanceToSquared(a.position));
      for (const mesh of sorted) {
        const { position, quaternion, geometry } = mesh;
        const style = mesh.material.uniforms.style.value;
        const cell=mesh.userData.cell;
        const layer=mesh.material.uniforms.inclusion.value.image;
        const centerPx=project(position.clone());
        const radius=project(position.clone().add(new V(mesh.scale.x,0,0))).x-centerPx.x;
        const faces = geometry.userData.faces;
        const rotate = v => v.clone().applyQuaternion(quaternion);
        for (const face of faces) {
          const n = rotate(face.n);
          const center = rotate(face.center).multiplyScalar(mesh.scale.x).add(position);
          if (n.dot(camera.position.clone().sub(center))<=0) continue;
          const p = project(center.clone());
          const direction = d => project(center.clone().addScaledVector(rotate(d),mesh.scale.x*face.size*.1)).sub(p).multiplyScalar(10);
          const right=direction(face.right), up=direction(face.up);
          ctx.save();
          ctx.beginPath();
          for (const corner of face.corners) {
            const point=project(rotate(corner).multiplyScalar(mesh.scale.x).add(position));
            ctx.lineTo(point.x,point.y);
          }
          ctx.closePath();
          ctx.strokeStyle = '#'+finishes[style].colors[2];
          ctx.lineWidth = 1.6;
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.clip();
          ctx.setTransform(right.x,right.y,-up.x,-up.y,p.x,p.y);
          ctx.globalAlpha=1-finishes[style].transmission*.7;
          ctx.drawImage(DiceFinishes.tile(style),face.value*57%128,face.value*79%128,384,384,-.6,-.6,1.2,1.2);
          ctx.globalAlpha=1;
          if(finishes[style].spark) {
            ctx.save();ctx.resetTransform();
            const s=cell.z*layer.width*1.16, d=radius*1.16;
            ctx.drawImage(layer,cell.x*layer.width-s,cell.y*layer.height-s,2*s,2*s,centerPx.x-d,centerPx.y-d,2*d,2*d);
            ctx.restore();
          }
          const light = -.31*n.x+.65*n.y+.3*n.z;
          ctx.fillStyle = light>.46 ? '#fffaff32' : `rgba(5,3,24,${.33-.48*light})`;
          ctx.fill();
          engrave(ctx,face.polygon,face.label,faces.length,finishes[style]);
          ctx.restore();
        }
      }
    }
    return {
      setPixelRatio(value) { ratio=value; },
      setSize(w,h) { canvas.width=w*ratio; canvas.height=h*ratio; },
      render
    };
  }

  function create(canvas) {
    // Retain the last frame while idle, including Firefox compositor repaints.
    const context = canvas.getContext('webgl2', { alpha:true, antialias:true, preserveDrawingBuffer:true });
    const renderer = context ? new THREE.WebGLRenderer({ canvas, context, alpha:true }) : canvasRenderer(canvas);
    const scene = new THREE.Scene();
    const tray = createTray(document.getElementById('pad'),document.getElementById('shadows'));
    const interiors = createInteriors();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const thumbnail = new THREE.OrthographicCamera(-1,1,1,-1,1,100);
    thumbnail.position.copy(tray.camera.position).setLength(20);
    thumbnail.quaternion.copy(tray.camera.quaternion);
    thumbnail.updateMatrixWorld();
    const shapes = new Map(), materials = new Map(), surfaces = new Map();
    const texels = new Uint8Array(256*256*4);
    let seed = 287;
    for (let i=0; i<texels.length; i++) {
      seed = Math.imul(seed,1664525)+1013904223 >>> 0;
      texels[i] = seed >>> 24;
    }
    for (let y=0; y<256; y++) {
      for (let x=0; x<256; x++) {
        texels[4*(x+y*256)+1] = texels[4*((x+37)%256 + (y+17)%256*256)];
      }
    }
    const grain = new THREE.DataTexture(texels,256,256);
    grain.minFilter = grain.magFilter = THREE.LinearFilter;
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.needsUpdate = true;
    function material(kind,style) {
      if (!shapes.has(kind)) shapes.set(kind,shape(kind));
      const { map, texel, atlasGrid } = shapes.get(kind);
      const key = `${kind}:${style}`;
      if (!materials.has(key)) {
        const [low,mid,high,ink] = finishes[style].colors.map(hex => new THREE.Color(parseInt(hex,16)).convertLinearToSRGB());
        const uniforms = {};
        const {transmission, darkInk=false} = finishes[style];
        if (finishes[style].paint && !surfaces.has(style)) {
          const texture=new THREE.CanvasTexture(DiceFinishes.tile(style));
          texture.flipY=false;
          surfaces.set(style,texture);
        }
        const surface=surfaces.get(style) || grain;
        const inclusion=interiors.texture, cell=new V();
        for (const [key, value] of Object.entries({ grain, marks:map, texel, low, mid, high, ink, style, transmission,
                                                    darkInk, surface, atlasGrid, inclusion, cell })) {
          uniforms[key] = { value };
        }
        materials.set(key,new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent:transmission>0 }));
      }
      return materials.get(key);
    }
    function die(kind,style,index=0) {
      const surface=material(kind,style);
      const mesh = new THREE.Mesh(shapes.get(kind).geometry,surface);
      mesh.userData.kind=kind;
      interiors.init(mesh,index);
      mesh.onBeforeRender=()=>{
        const mat=mesh.material;
        if (!finishes[mat.uniforms.style.value].spark) return;
        mat.uniforms.cell.value.copy(mesh.userData.cell);
        mat.uniformsNeedUpdate=true;
      };
      return mesh;
    }

    // Render previews only when needed. Borrow the renderer for the whole
    // batch, then restore the actual scene without disturbing a landed roll.
    function previews(targets) {
      const gallery = new THREE.Scene();
      renderer.setPixelRatio(1);
      renderer.setSize(224,224,false);
      for (const [index,target] of targets) {
        const d = die(20,index);
        gallery.add(d);
        d.quaternion.copy(thumbnail.quaternion).multiply(rotation(.13,-.18,.16)).multiply(shapes.get(20).rotations[20]);
        interiors.paint([d],finishes[index],thumbnail);
        renderer.render(gallery,thumbnail);
        target.width = target.height = 224;
        target.getContext('2d').drawImage(canvas,0,0);
        gallery.clear();
      }
      if (width) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width,height,false);
        renderDice();
      }
    }

    let pieces=[], style=DiceFinishes.defaultIndex, tail, rolling=false;
    let width, height, ratio;
    function resize() {
      const w=canvas.clientWidth, h=canvas.clientHeight, scale=Math.min(devicePixelRatio,2);
      if (width===w && height===h && ratio===scale) return;
      width=w;
      height=h;
      ratio=scale;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width,height,false);
      tray.resize(width,height,ratio);
      render();
    }
    function renderDice() {
      interiors.paint(pieces,finishes[style],tray.camera,tray.toTray);
      renderer.render(scene,tray.camera);
    }
    function render() {
      tray.shade(pieces,finishes[style]);
      renderDice();
    }
    canvas.addEventListener('webglcontextrestored',render);
    function tilt(x,y) {
      const {x:oldX,y:oldY}=tray.up;
      tray.setTilt(x,y);
      if (finishes[style].liquid && !reduced.matches) {
        for (const mesh of pieces) interiors.rock(mesh,oldX-tray.up.x,oldY-tray.up.y);
        if (!rolling) shimmer();
      }
      if (!rolling) render();
    }
    // The core can outlast the roll. Don't block the next throw or run at idle.
    function shimmer() {
      cancelAnimationFrame(tail);
      if (!pieces.length || !finishes[style].spark || reduced.matches) return;
      const liquid=finishes[style].liquid;
      let previous=performance.now(), remaining=liquid ? 1.15 : .68;
      function animate(now) {
        const dt=Math.max(0,Math.min((now-previous)/1000,.08));
        previous=now;
        remaining-=dt;
        interiors.tick(dt);
        if (liquid && (remaining<=0 || reduced.matches)) {
          pieces.forEach(interiors.settle);
        } else if (liquid) {
          const steps=Math.ceil(dt/DicePhysics.dt);
          for(let i=0;i<steps;i++) for(const mesh of pieces) interiors.advance(mesh,dt/steps);
        }
        renderDice();
        if(remaining>0 && !reduced.matches) tail=requestAnimationFrame(animate);
      }
      tail=requestAnimationFrame(animate);
    }
    function setFinish(index) {
      style=index;
      tray.setAccent('#'+finishes[index].colors[2]);
      if (!pieces.length) return;
      for (const mesh of pieces) {
        interiors.settle(mesh);
        mesh.material=material(mesh.userData.kind,style);
      }
      render();
      shimmer();
    }
    function ready(pool) {
      scene.clear();
      // The two dice of each d100 stay adjacent in the array, even when
      // other die types share their tray and the collision solver.
      const kinds=[];
      for (const [sides,count] of pool) {
        for (let i=0;i<count;i++) {
          if (sides===100) kinds.push('tens','ones');
          else kinds.push(sides);
        }
      }
      const {scale,slots}=DicePhysics.layout(kinds.length);
      pieces=slots.map((slot,i)=>{
        const kind=kinds[i];
        const mesh=die(kind,style,i);
        scene.add(mesh);
        const {rotations,hull}=shapes.get(kind);
        const value=typeof kind==='number' ? (kind-1+i*Math.ceil(kind*.4))%kind+1 : 0;
        const sign=i%2 ? 1 : -1;
        const pitch=kind===4 ? Math.PI : kind===6 ? 0 : .26;
        mesh.quaternion.copy(rotation(pitch,kind===4 ? 0 : sign*.15,-sign*.18)).multiply(rotations[value]);
        const z=hull.bevel-Math.min(...hull.points.map(p=>p.clone().applyQuaternion(mesh.quaternion).z));
        mesh.position.copy(slot).setZ(z).multiplyScalar(scale);
        mesh.scale.setScalar(scale);
        return mesh;
      });
      render();
      shimmer();
    }
    function roll(finish,hit) {
      cancelAnimationFrame(tail);
      rolling=true;
      const sim=DicePhysics.create(pieces.map(mesh=>shapes.get(mesh.userData.kind).hull),tray.up);
      sim.throwDice();
      const instant=reduced.matches;
      // The simulation ticks at 150 Hz. Blend its last two poses for the screen's
      // actual refresh rate, then use the exact settled pose for the result.
      const prior=instant ? null : sim.bodies.map(b=>({pos:b.pos.clone(),q:b.q.clone()}));
      let previous=performance.now(), elapsed=0, lastHit=-Infinity;
      function frame(now) {
        elapsed+=instant ? 8 : Math.min(.1,Math.max(0,(now-previous)/1000));
        previous=now;
        let impact=0;
        while (elapsed>=DicePhysics.dt && !sim.done()) {
          if (prior && elapsed<2*DicePhysics.dt) {
            for (let i=0;i<prior.length;i++) {
              prior[i].pos.copy(sim.bodies[i].pos);
              prior[i].q.copy(sim.bodies[i].q);
            }
          }
          impact=Math.max(impact,sim.step());
          if (finishes[style].spark) interiors.tick(DicePhysics.dt);
          if (!instant && finishes[style].liquid) {
            for(let i=0;i<pieces.length;i++) interiors.advance(pieces[i],DicePhysics.dt,sim.bodies[i],tray.toWorld);
          }
          elapsed-=DicePhysics.dt;
        }
        if (!instant && impact>2.4 && now-lastHit>65) {
          hit(Math.min(1,impact/14),pieces.length);
          lastHit=now;
        }
        const settled=sim.done(), blend=elapsed/DicePhysics.dt;
        sim.bodies.forEach((body,i)=>{
          const mesh=pieces[i];
          if (settled || !prior) {
            if (instant && finishes[style].liquid) interiors.settle(mesh);
            mesh.quaternion.copy(body.q);
            mesh.position.copy(body.pos);
          } else {
            mesh.quaternion.slerpQuaternions(prior[i].q,body.q,blend);
            mesh.position.lerpVectors(prior[i].pos,body.pos,blend);
          }
          mesh.position.multiplyScalar(sim.scale);
        });
        render();
        if (!settled) return requestAnimationFrame(frame);
        rolling=false;
        shimmer();
        const faces=sim.bodies.map(DicePhysics.value);
        const values=[];
        for (let i=0;i<faces.length;i++) {
          if (pieces[i].userData.kind==='tens') {
            values.push((faces[i]%10)*10 + faces[i+1]%10 || 100);
            i++;
          } else values.push(faces[i]);
        }
        finish(values);
      }
      frame(previous);
    }
    return { previews, resize, ready, setFinish, roll, tilt };
  }
  return { finishes, create };
})();
