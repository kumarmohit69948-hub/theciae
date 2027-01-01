// Film: the light, the air and the lens of the 3D pictures. One sun, a sky with clouds, haze that thickens with distance,
// soft shade worked out once for each place, surfaces painted by the graphics chip, and a lens that focuses, glows and develops the picture.
import * as T from './vendor/three/0.185.1/three.module.min.js';
export { T };
const PI = Math.PI;
export const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ---- what every surface shares: time, sun, sky and air ----
export const A = {
  uT: { value: 0 }, uF: { value: null }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() }, uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uWarm: { value: new T.Color() },
  uAir: { value: new T.Vector4(.002, .01, .4, 1) },   // haze per metre, ground mist per metre, how fast mist thins with height, glow round the sun
  uSky: { value: new T.Vector4(3.2, .5, .5, 1) },     // how fast the horizon colour fades, streaks, puffs, sun disc
  uFin: { value: new T.Vector4(1, .05, .25, .012) }, uGrade: { value: new T.Vector4(1.15, 1.05, .02, .012) }, uDirect: { value: 0 }, uPix: { value: new T.Vector2(1, 1) }, // exposure, glow, vignette, grain; contrast, colour, warm lights, cool darks; 1 = no lens, straight to the screen
};
// from light to picture: exposure, the curve of film, contrast and colour
const ROOM = /* glsl */`
uniform vec4 uFin,uGrade;
vec3 agx(vec3 c){ c=mat3(.842479062,.0423282422,.0423756549,.0784335999,.878468636,.0784336,.0792237451,.0791661274,.879142973)*max(c,vec3(1e-7)); c=clamp((log2(c)+12.47393)/16.5,0.,1.); vec3 a=c*c,b=a*a; return 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232; }
vec3 develop(vec3 c,vec2 v){ vec2 e=(v-.5)*vec2(1.15,1.); c*=1.-uFin.z*smoothstep(.12,.62,dot(e,e)*1.5); c=agx(c*uFin.x); c=pow(max(c,vec3(0.)),vec3(uGrade.x)); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(l+(c-l)*uGrade.y,0.); c+=vec3(uGrade.z,uGrade.z*.35,-uGrade.z)*(l-.35)+vec3(-uGrade.w*.6,0.,uGrade.w)*(1.-l)*(1.-l); return mat3(1.196879,-.0528968,-.0529716,-.0980208,1.151903,-.0980434,-.0990297,-.0989611,1.151073)*c; }
`;
// seen(): a colour that came out as "not a number" (the very edge of a blade can) turns into haze, not a black dot
export const AIR = ROOM + /* glsl */`
uniform vec3 uSun,uSunC,uZen,uHor,uWarm; uniform vec4 uAir; uniform float uDirect; uniform vec2 uPix;
vec3 seen(vec3 c){ c=mix(uHor*.3,c,lessThan(abs(c),vec3(6e4))); return uDirect>.5?clamp(develop(min(c,vec3(60.)),gl_FragCoord.xy/uPix),0.,1.):c; }
vec3 airLight(vec3 d){ vec2 a=d.xz/(length(d.xz)+1e-4),b=uSun.xz/(length(uSun.xz)+1e-4); float s=.5+.5*dot(a,b),g=max(dot(d,uSun),0.); return mix(uHor,uWarm,s*s*s*.85)+uSunC*uAir.w*(.05*pow(g,6.)+.16*pow(g,48.)); }
float airDepth(vec3 p){ vec3 v=p-cameraPosition; float d=length(v),k=uAir.z,y=(p.y-cameraPosition.y)*k,m=abs(y)>.002?(1.-exp(-y))/y:1.; return 1.-exp(-(uAir.x*d+uAir.y*d*m*exp(-max(cameraPosition.y,0.)*k))); }
vec3 haze(vec3 c,vec3 p){ return mix(c,airLight(normalize(p-cameraPosition)),airDepth(p)); }
`;
export const SKY = /* glsl */`
uniform sampler2D uF; uniform vec4 uSky; uniform float uT;
float puffs(vec2 q){ vec4 a=texture2D(uF,q),b=texture2D(uF,q*3.3+a.gb*.09); return a.r*.62+b.r*.3+.08*texture2D(uF,q*9.1).r; }
float streaks(vec2 q){ vec4 a=texture2D(uF,q*vec2(.5,1.)); vec4 b=texture2D(uF,q*vec2(1.1,3.7)+a.gr*.16); return a.g*.5+b.g*.5; }
vec3 sky(vec3 d,float disc){
  float g=max(dot(d,uSun),0.); vec3 h=airLight(normalize(vec3(d.x,.0001,d.z))); float y=max(d.y,0.); vec3 c=mix(h,uZen,1.-exp(-y*uSky.x));
  c+=uSunC*(.05*pow(g,5.)+.2*pow(g,70.)+.8*pow(g,900.));
  if(d.y>.004){ vec2 q=d.xz/(d.y+.09); vec2 s2=uSun.xz/(length(uSun.xz)+1e-4); float far=smoothstep(.0,.16,d.y);
    float s=streaks(q*.052+vec2(uT*.00008,.3)),sd=smoothstep(.56-.16*uSky.y,.86-.1*uSky.y,s)*uSky.y; c=mix(c,mix(uHor*1.02,uWarm*1.12,pow(g,1.5)*.7+.3)+uSunC*.12*pow(g,7.),sd*far*.75);
    vec2 r=q*.075+vec2(uT*.00012,0.); float p=puffs(r),lo=.72-.3*uSky.z,k=smoothstep(lo,lo+.2,p); if(k>.001){ float t=smoothstep(lo,lo+.34,puffs(r+s2*.012)),u=smoothstep(lo,lo+.34,puffs(r+s2*.03)); float lit=exp(-(t*1.4+u*1.1)); vec3 sh=mix(uHor*.62,uZen*.8,.45),li=mix(uWarm,uSunC*.4+uHor*.7,.55)*1.1; c=mix(c,mix(sh,li,lit)+uSunC*.35*pow(g,10.)*(1.-k*.7),k*mix(.25,1.,far)*min(1.,uSky.z*2.)); } }
  if(disc>0.) c+=uSunC*disc*smoothstep(.999978,.999988,g);
  return c; }
`;
// ---- drawing with the graphics chip ----
const QUAD = new T.BufferGeometry(); QUAD.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); QUAD.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const CAM = new T.Camera();
export class Pass {
  constructor(frag, uniforms = {}, o = {}) { this.u = uniforms; this.m = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v;\n' + frag, ...o }); const q = new T.Mesh(QUAD, this.m); q.frustumCulled = false; this.s = new T.Scene(); this.s.add(q); }
  draw(gl, target = null, layer = 0) { const a = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(target, layer); gl.render(this.s, CAM); gl.autoClear = a; }
  dispose() { this.m.dispose(); }
}
// noise that repeats without a seam. p runs 0..1, n is how many lumps across
export const NOISE = /* glsl */`
vec3 rnd(vec2 c,float s,float n){ uvec3 q=uvec3(ivec3(ivec2(mod(c,n)),int(s))); q=q*1664525u+1013904223u; q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; q^=q>>16u; q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; return vec3(q)/4294967295.; }
float gn(vec2 p,float n,float s){ p*=n; vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
#define GR(o) dot(rnd(i+o,s,n).xy*2.-1.,f-o)
  return mix(mix(GR(vec2(0.)),GR(vec2(1.,0.)),u.x),mix(GR(vec2(0.,1.)),GR(vec2(1.)),u.x),u.y); }
float fb(vec2 p,float n,float s,int k){ float a=.5,v=0.; for(int i=0;i<k;i++){ v+=a*gn(p,n,s+float(i)*7.); n*=2.; a*=.5; } return v; }
vec4 wo(vec2 p,float n,float s,float j){ p*=n; vec2 i=floor(p),f=p-i; float a=9.,b=9.; vec3 id=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec3 r=rnd(i+o,s,n); vec2 d=o+.5+(r.xy-.5)*j-f; float q=dot(d,d); if(q<a){ b=a; a=q; id=r; } else if(q<b) b=q; } return vec4(sqrt(a),sqrt(b),id.z,id.x); }
`;
const target = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, ...o });
export function clouds(gl, n = 512) { // the lumps clouds, stains and gusts are made from
  const t = target(n, n), p = new Pass(NOISE + 'void main(){ float a=.5+.95*fb(v,4.,3.,6),w=0.,k=.5; for(int i=0;i<4;i++){ w+=k*(1.-wo(v,5.*pow(2.,float(i)),40.+float(i),.95).x); k*=.5; } gl_FragColor=vec4(clamp(a*.55+(w/.94-.35)*.9,0.,1.),clamp(.5+.95*fb(v,3.,9.,7),0.,1.),clamp(w/.94,0.,1.),clamp(.5+.9*fb(v,24.,21.,4),0.,1.)); }'); p.draw(gl, t); p.dispose(); gl.setRenderTarget(null); t.texture.anisotropy = 4; return A.uF.value = t.texture;
}
// a surface seen from above: `look` sets float h (height 0..1), vec3 c (colour, as light) and float r (roughness). Gives a colour picture and a slope picture
export function surface(gl, n, look, o = {}) {
  const hf = target(n, n, { type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearFilter }), map = target(n, n), slope = target(n, n), src = NOISE + 'void look(vec2 p,out float h,out vec3 c,out float r){ ' + look + ' }\n';
  const a = new Pass(src + 'void main(){ float h,r; vec3 c; look(v,h,c,r); gl_FragColor=vec4(h,r,0.,1.); }'), b = new Pass(src + 'uniform sampler2D t; uniform float q; void main(){ float h,r,o=0.; vec3 c; look(v,h,c,r); for(int i=0;i<16;i++){ float a=float(i)*2.39996,d=q*(1.5+float(i)*' + (o.reach || 1.6).toFixed(2) + '); o+=max(0.,texture2D(t,v+vec2(cos(a),sin(a))*d).r-h-.02)/(1.+float(i)*.12); } o=exp(-o*' + (o.dark || .55).toFixed(2) + '); gl_FragColor=vec4(sqrt(clamp(c*mix(.35,1.,o),0.,1.)),o); }', { t: { value: hf.texture }, q: { value: 1 / n } }), d = new Pass('uniform sampler2D t; uniform float q; void main(){ float x=texture2D(t,v+vec2(q,0.)).r-texture2D(t,v-vec2(q,0.)).r,y=texture2D(t,v+vec2(0.,q)).r-texture2D(t,v-vec2(0.,q)).r; vec2 h=texture2D(t,v).rg; gl_FragColor=vec4(clamp(vec2(x,y)*' + (o.steep || 2).toFixed(2) + '*.5+.5,0.,1.),h.g,h.r); }', { t: { value: hf.texture }, q: { value: 1 / n } });
  a.draw(gl, hf); b.draw(gl, map); d.draw(gl, slope); gl.setRenderTarget(null); for (const p of [a, b, d]) p.dispose(); hf.dispose(); map.texture.anisotropy = slope.texture.anisotropy = o.aniso || 8; return { map: map.texture, slope: slope.texture };
}
// ---- soft shade: how much of the sky each point of a box can see, worked out once by looking at the place from many directions ----
const SHADE = /* glsl */`
uniform sampler2D uVis; uniform mat4 uVisM; uniform vec4 uVisN; uniform vec3 uVisP;
vec4 visLayer(vec2 q,float k){ vec2 g=vec2(mod(k,uVisN.w),floor(k/uVisN.w)); return texture2D(uVis,(g*uVisN.xz+clamp(q*uVisN.xz,vec2(.5),uVisN.xz-.5))/uVisP.xy); }
float skySeen(vec3 p,vec3 n){ vec3 q=(uVisM*vec4(p+n*uVisP.z,1.)).xyz; vec3 e=min(q,1.-q); float edge=min(min(e.x,e.z),1.-q.y)*10.; if(edge<=0.) return 1.; float y=clamp(q.y*uVisN.y-.5,0.,uVisN.y-1.001),k=floor(y); vec4 s=mix(visLayer(q.xz,k),visLayer(q.xz,k+1.),y-k); vec3 m=normalize(mat3(uVisM)*n/vec3(length(uVisM[0]),length(uVisM[1]),length(uVisM[2])));
  float full=.5+.5*n.y,a=clamp((.5*s.w+dot(s.xyz,m))/max(full,.14),0.,1.); return mix(1.,mix(s.w*.9,a,smoothstep(-.5,.3,n.y)),clamp(edge,0.,1.)); }
`;
export class Shade {
  constructor(min, max, nx, ny, nz) {
    const cols = Math.max(1, Math.min(ny, Math.round(Math.sqrt(ny * nz / nx)))), rows = Math.ceil(ny / cols); Object.assign(this, { min, max, nx, ny, nz, cols, rows });
    this.rt = new T.WebGLRenderTarget(nx * cols, nz * rows, { type: T.HalfFloatType, depthBuffer: false }); const s = [0, 1, 2].map(i => max[i] - min[i]);
    this.box = new T.Matrix4().makeScale(1 / s[0], 1 / s[1], 1 / s[2]).multiply(new T.Matrix4().makeTranslation(-min[0], -min[1], -min[2]));
    this.u = { uVis: { value: this.rt.texture }, uVisM: { value: this.box.clone() }, uVisN: { value: new T.Vector4(nx, ny, nz, cols) }, uVisP: { value: new T.Vector3(nx * cols, nz * rows, .8 * Math.max(s[0] / nx, s[2] / nz)) } };
  }
  turn(o) { o.updateWorldMatrix(true, false); this.u.uVisM.value.copy(this.box).multiply(new T.Matrix4().copy(o.matrixWorld).invert()); }
  // scene: draws whatever in it casts a shadow and is visible now
  bake(gl, scene, dirs = 48, size = 1024) {
    const { min, max, nx, ny, nz, cols, rows } = this, c = new T.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2), R = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2, l = new T.DirectionalLight(), cam = new T.Camera(), was = gl.shadowMap.needsUpdate, on = gl.shadowMap.enabled;
    l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: .1, far: R * 2 + 30 }); l.shadow.camera.updateProjectionMatrix(); l.target.position.copy(c); l.target.updateMatrixWorld(); l.shadow.bias = -.0008;
    const u = { m: { value: null }, sm: { value: l.shadow.matrix }, d: { value: new T.Vector4() }, a: { value: new T.Vector3(...min) }, b: { value: new T.Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2]) }, n: { value: new T.Vector4(nx, ny, nz, cols) }, r: { value: rows } };
    const p = new Pass('uniform highp sampler2DShadow m; uniform mat4 sm; uniform vec4 d,n; uniform vec3 a,b; uniform float r; void main(){ vec2 g=v*vec2(n.w,r),c=floor(g),f=g-c; float k=c.y*n.w+c.x; vec3 q=a+b*vec3(f.x,(k+.5)/n.y,f.y); vec4 s=sm*vec4(q,1.); float o=texture(m,s.xyz-vec3(0.,0.,.0008)); gl_FragColor=vec4(d.xyz,1.)*d.w*o; }', u, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
    gl.setRenderTarget(this.rt); const cc = new T.Color(), ca = gl.getClearAlpha(); gl.getClearColor(cc); gl.setClearColor(0, 0); gl.clear(true, false, false); gl.shadowMap.enabled = true; scene.updateMatrixWorld(); const tiny = new T.WebGLRenderTarget(1, 1), s0 = new T.Scene(), m0 = new T.Mesh(QUAD, new T.MeshBasicMaterial({ colorWrite: false, depthTest: false })); m0.frustumCulled = false; m0.onBeforeRender = () => gl.shadowMap.render([l], scene, cam); s0.add(m0); // the library only draws shadows while it is drawing something
    for (let i = 0; i < dirs; i++) { const y = (i + .5) / dirs, h = Math.sqrt(1 - y * y), w = i * 2.39996323; l.position.set(c.x + Math.cos(w) * h * (R + 20), c.y + y * (R + 20), c.z + Math.sin(w) * h * (R + 20)); l.updateMatrixWorld(); u.d.value.set(Math.cos(w) * h, y, Math.sin(w) * h, 1 / dirs); gl.shadowMap.needsUpdate = true; gl.setRenderTarget(tiny); gl.render(s0, cam); u.m.value = l.shadow.map.depthTexture; p.draw(gl, this.rt); }
    gl.setRenderTarget(null); gl.setClearColor(cc, ca); gl.shadowMap.needsUpdate = was; gl.shadowMap.enabled = on; l.shadow.map.dispose(); l.dispose(); p.dispose(); tiny.dispose(); return this;
  }
}
// ---- every material goes through here: haze by distance, soft shade, and the same sun ----
export function film(m, o = {}) {
  const kept = m.userData.film ||= { was: m.onBeforeCompile, key: m.customProgramCacheKey.bind(m)() }, { was, key } = kept, sh = o.shade; m.fog = m.toneMapped = false;
  m.onBeforeCompile = (s, g) => {
    if (was) was.call(m, s, g); Object.assign(s.uniforms, A, sh ? sh.u : {});
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWp=(modelMatrix*wq).xyz;');
    s.fragmentShader = 'varying vec3 vWp;\n' + AIR + (sh ? SHADE : '') + s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (sh ? '{ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); float sv=skySeen(vWp,wn); reflectedLight.indirectDiffuse*=sv;\n#ifdef STANDARD\n reflectedLight.indirectSpecular*=mix(sv*sv,sqrt(sv),.3);\n#endif\n }' : '') + (o.after || '')).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n ' + (o.pre ? '{ float pa=max(gl_FragColor.a,.004); gl_FragColor.rgb=seen(haze(gl_FragColor.rgb/pa,vWp))*pa; }' : 'gl_FragColor.rgb=seen(haze(gl_FragColor.rgb,vWp));')).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => key + '|film' + (sh ? 1 : 0) + (o.pre ? 'p' : '') + (o.key || ''); return m;
}
// walls and floors are painted by where they stand, so that courses run on from piece to piece
export function masonry(t, size, o = {}) {
  const m = new T.MeshStandardMaterial({ roughness: o.rough ?? .9 }), u = { uM: { value: t.map }, uS: { value: t.slope }, uTint: { value: new T.Color(...(o.tint || [1, 1, 1])) } }, k = (1 / size).toFixed(4);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vL,vLn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position; vLn=normal;\n#ifdef USE_INSTANCING\n vL=(instanceMatrix*vec4(position,1.)).xyz; vLn=mat3(instanceMatrix)*normal;\n#endif'); s.fragmentShader = 'varying vec3 vL,vLn; uniform sampler2D uM,uS,uF; uniform vec3 uTint; vec2 bq; vec3 bx,by;\n' + s.fragmentShader
    .replace('#include <color_fragment>', `vec3 bn=normalize(vLn),ba=abs(bn); ${o.roof ? 'bx=normalize(cross(vec3(0.,1.,0.),bn)); by=cross(bn,bx); bq=vec2(dot(vL,bx),dot(vL,by));' : 'if(ba.y>.7){ bx=vec3(1.,0.,0.); by=vec3(0.,0.,1.); bq=vL.xz; } else { bx=normalize(vec3(bn.z,0.,-bn.x)); by=vec3(0.,1.,0.); bq=vec2(dot(vL,bx),vL.y); }'} vec4 a=texture2D(uM,bq*${k}); diffuseColor.rgb=a.rgb*a.rgb*uTint; float gs=texture2D(uF,bq*.045).g,gr=texture2D(uF,vec2(bq.x*.35,bq.y*.03)).r; diffuseColor.rgb*=.72+.56*gs; diffuseColor.rgb*=mix(1.,.55+.7*gr,${(o.streak ?? .35).toFixed(2)}*step(ba.y,.7));`)
    .replace('#include <roughnessmap_fragment>', o.gloss ? `float roughnessFactor=clamp(texture2D(uS,bq*${k}).b*(.75+.6*gs),.05,1.);` : '#include <roughnessmap_fragment>')
    .replace('#include <normal_fragment_maps>', `{ vec2 sl=(texture2D(uS,bq*${k}).rg*2.-1.)*${(o.deep ?? .8).toFixed(2)}; vec3 wn=normalize(bn-bx*sl.x-by*sl.y); normal=normalize((viewMatrix*vec4(wn,0.)).xyz)*faceDirection; }`); };
  m.customProgramCacheKey = () => 'masonry' + (o.roof ? 1 : 0) + (o.gloss ? 'g' : '') + k + (o.streak ?? '') + (o.deep ?? ''); return film(m, { shade: o.shade });
}
// softer shadows than the library's five samples
export function softShadows(taps = 9) { const C = T.ShaderChunk, k = 'shadowmap_pars_fragment'; if (!C[k].includes('TAPS')) C[k] = C[k].replace(/shadow = \(\s*(?:texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \) \)[\s+]*){5}\) \* 0\.2;/, `shadow = 0.; /* TAPS */ for ( int i = 0; i < ${taps}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${taps}, phi ) * radius, shadowCoord.z ) ); shadow /= ${taps}.;`); return C[k].includes('TAPS'); }
export function skyDome() { const m = new T.ShaderMaterial({ uniforms: A, side: T.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: 'varying vec3 d;\n' + AIR + SKY + 'void main(){ gl_FragColor=vec4(seen(sky(normalize(d),60.)),1.); }' }), o = new T.Mesh(new T.SphereGeometry(1, 24, 16), m); o.frustumCulled = false; o.renderOrder = 20; return o; }
// what shiny and shaded things receive from the sky and the ground around them
const makers = new WeakMap(); export const doneWithSkies = gl => { makers.get(gl)?.dispose(); makers.delete(gl); };
export function surroundings(gl, land = '#6B6240', k = .3, size = 128) {
  const s = new T.Scene(), m = new T.ShaderMaterial({ uniforms: { ...A, uLand: { value: new T.Color(land).multiplyScalar(k) } }, side: T.BackSide, toneMapped: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; uniform vec3 uLand;\n' + AIR + SKY + 'void main(){ vec3 e=normalize(d); vec3 c=sky(e,0.),g=uLand*(uSunC*max(uSun.y,.12)*1.6+uHor*.8+uZen*.4); gl_FragColor=vec4(min(mix(g,c,smoothstep(-.03,.03,e.y)),vec3(12.)),1.); }' }); s.add(new T.Mesh(new T.SphereGeometry(10, 32, 24), m)); const p = makers.get(gl) || makers.set(gl, new T.PMREMGenerator(gl)).get(gl), r = p.fromScene(s, 0, .1, 50, { size }); m.dispose(); s.children[0].geometry.dispose(); r.texture.free = () => r.dispose(); return r.texture;
}
// ---- the lens and the darkroom ----
export const grade = o => { A.uFin.value.set(o.exposure ?? 1, o.glow ?? .05, o.vignette ?? .22, o.grain ?? .012); A.uGrade.value.set(o.contrast ?? 1.15, o.colour ?? 1.05, o.warm ?? .02, o.cool ?? .012); };
// one kind of light: where the sun is, its colour and strength, the sky's colours (light, not screen colours), the air
const cA = new T.Color(), lin = (c, v) => Array.isArray(v) ? c.setRGB(...v, T.LinearSRGBColorSpace) : c.set(v);
export function weather(o, sun) { A.uSun.value.set(...o.sun).normalize(); lin(A.uSunC.value, o.col).multiplyScalar(o.power / PI); lin(A.uZen.value, o.zen); lin(A.uHor.value, o.hor); lin(A.uWarm.value, o.warm); A.uAir.value.set(...o.air); A.uSky.value.set(...o.sky); if (sun) { lin(sun.color, o.col); sun.intensity = o.power; } }
const num = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = v => lin(cA, v).toArray();
export const between = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { sun: num(a.sun, b.sun, t), col: num(rgb(a.col), rgb(b.col), t), power: a.power + (b.power - a.power) * t, zen: num(a.zen, b.zen, t), hor: num(a.hor, b.hor, t), warm: num(a.warm, b.warm, t), air: num(a.air, b.air, t), sky: num(a.sky, b.sky, t), land: '#' + cA.set(a.land).lerp(new T.Color(b.land), t).getHexString(), landk: a.landk + (b.landk - a.landk) * t };
const DEPTH = 'uniform sampler2D z; uniform vec4 uNF; float far(vec2 p){ float d=texture2D(z,p).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } uniform vec4 uLens; float blur(float d){ return clamp(1.-uLens.x/d,-1.,uLens.y); }\n';
export class Lens {
  constructor(gl, fine = true, samples = 4) {
    this.gl = gl; this.fine = fine; gl.toneMapping = T.NoToneMapping; const H = T.HalfFloatType, V2 = () => ({ value: new T.Vector2() }), V4 = () => ({ value: new T.Vector4() });
    this.main = new T.WebGLRenderTarget(4, 4, { type: H, samples, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = T.NearestFilter;
    this.half = new T.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.soft = new T.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false }); this.glow = new T.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false }); this.occ = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.occ2 = this.occ.clone();
    const u = this.u = { t: { value: this.main.texture }, z: { value: this.main.depthTexture }, h: { value: this.half.texture }, s: { value: this.soft.texture }, g: { value: this.glow.texture }, o: { value: this.occ2.texture }, o1: { value: this.occ.texture }, px: V2(), hx: V2(), gx: V2(), uNF: V4(), uLens: V4(), uAO: V4(), uInv: { value: new T.Matrix4() }, uFin: A.uFin, uGrade: A.uGrade, uTime: { value: 0 } };
    this.pHalf = new Pass(DEPTH + 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=(vec2(mod(float(i),2.),floor(float(i)*.5))-.5)*px*2.; vec3 s=texture2D(t,v+o*.5).rgb; s=min(mix(vec3(0.),s,lessThan(abs(s),vec3(6e4))),vec3(60.)); float k=1./(1.+max(s.r,max(s.g,s.b))*.25); c+=s*k; w+=k; } gl_FragColor=vec4(c/w,blur(far(v))); }', u);
    this.pSoft = new Pass(`uniform sampler2D h; uniform vec2 hx; uniform vec4 uLens; void main(){ vec4 a=texture2D(h,v); float R=uLens.z,r0=abs(a.a)*R,tot=1.,nr=0.; vec3 c=a.rgb; float ph=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283; const int N=${fine ? 44 : 22}; for(int i=0;i<N;i++){ float q=sqrt((float(i)+.5)/float(N)),d=q*R,g=float(i)*2.39996+ph*.35; vec4 s=textureLod(h,v+vec2(cos(g),sin(g))*d*hx,R*${fine ? '.055' : '.085'}); float r=abs(s.a)*R; if(s.a>a.a) r=min(r,r0*2.); float m=smoothstep(d-1.,d+1.,r); c+=mix(c/tot,s.rgb,m); tot+=1.; nr+=m*step(s.a,-.02); } gl_FragColor=vec4(c/tot,clamp(nr/float(N)*2.4,0.,1.)); }`, u);
    this.pOcc = new Pass(DEPTH + 'uniform mat4 uInv; uniform vec4 uAO; uniform vec2 hx; vec3 at(vec2 p){ vec4 q=uInv*vec4(p*2.-1.,texture2D(z,p).r*2.-1.,1.); return q.xyz/q.w; } void main(){ vec3 p=at(v); if(-p.z>uAO.w){ gl_FragColor=vec4(1.); return; } vec3 a=at(v+vec2(hx.x,0.))-p,b=p-at(v-vec2(hx.x,0.)),c=at(v+vec2(0.,hx.y))-p,d=p-at(v-vec2(0.,hx.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float r=clamp(uAO.x*uAO.z/-p.z,2.,60.),o=0.; vec2 k=mod(floor(gl_FragCoord.xy),4.); float ph=(k.x*4.+k.y+.5)/16.; ph=fract(ph*7.); for(int i=0;i<11;i++){ float q=(float(i)+ph)/11.,g=(float(i)+ph)*2.39996*1.6; vec3 s=at(v+vec2(cos(g),sin(g))*q*r*hx)-p; float e=dot(s,s),f=max(0.,1.-e/(uAO.x*uAO.x)); o+=f*f*max(0.,dot(s,n)-.004*-p.z)/(sqrt(e)+.0001); } o=1.-clamp(o/11.*uAO.y,0.,1.); gl_FragColor=vec4(vec3(o),1.); }', u);
    this.pOcc2 = new Pass(DEPTH + 'uniform sampler2D o1; uniform vec2 hx; void main(){ float d=far(v),s=0.,w=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=v+(vec2(float(x),float(y))-1.5)*hx; float k=exp(-abs(far(q)-d)/(d*.02)*.7); s+=texture2D(o1,q).r*k; w+=k; } gl_FragColor=vec4(vec3((s+.01)/(w+.01)),1.); }', u);
    const CUBIC = 'vec3 cubic(sampler2D s,vec2 p,vec2 n,float l){ p=p*n-.5; vec2 f=fract(p); p-=f; vec2 f2=f*f,f3=f2*f,w0=f2-.5*(f3+f),w1=1.5*f3-2.5*f2+1.,w3=.5*(f3-f2),w2=1.-w0-w1-w3; w0=(1.-3.*f+3.*f2-f3)/6.; w3=f3/6.; w1=(4.-6.*f2+3.*f3)/6.; w2=1.-w0-w1-w3; vec2 a=w0+w1,b=w2+w3; vec4 q=vec4(p-.5+w1/a,p+1.5+w3/b)/n.xyxy; return (textureLod(s,q.xy,l).rgb*a.x+textureLod(s,q.zy,l).rgb*b.x)*a.y+(textureLod(s,q.xw,l).rgb*a.x+textureLod(s,q.zw,l).rgb*b.x)*b.y; }\n';
    this.pGlow = new Pass('uniform sampler2D h; uniform vec2 hx;\n' + CUBIC + `void main(){ vec3 c=vec3(0.); float w=0.; for(int i=2;i<${fine ? 8 : 7};i++){ float k=pow(1.18,float(i)); vec2 n=max(floor(1./hx/exp2(float(i))),vec2(1.)); c+=cubic(h,v+.25*hx,n,float(i))*k; w+=k; } gl_FragColor=vec4(c/w,1.); }`, u);
    this.pEnd = new Pass(DEPTH + CUBIC + ROOM + `uniform sampler2D t,s,g,o; uniform vec2 gx,px; uniform float uTime;
      void main(){ vec3 c=texture2D(t,v).rgb; ${fine ? 'if(uAO1>0.){ float a=texture2D(o,v).r; c*=mix(vec3(1.),mix(vec3(a),pow(vec3(a),vec3(1.15,1.05,.95)),.6),uAO1); }' : ''}
        if(uLens.z>0.){ vec4 q=texture2D(s,v); float k=max(smoothstep(.7,2.6,abs(blur(far(v)))*uLens.z),q.a); c=mix(c,q.rgb,k); }
        c=mix(c,cubic(g,v,gx,0.),uFin.y); c=develop(c,v); float l=dot(c,vec3(.2126,.7152,.0722)),n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uTime,vec2(.06711056,.00583715))))-.5; c+=n*(uFin.w*max(0.,1.-l)+.004); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`.replace(/uAO1/g, 'uAOk').replace('void main(){ vec3 c=texture2D(t', 'uniform float uAOk; void main(){ vec3 c=texture2D(t'), Object.assign(u, { uAOk: { value: 0 } }));
  }
  size(w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1), c = Math.max(1, w >> 3), d = Math.max(1, h >> 3), u = this.u; this.main.setSize(w, h); this.half.setSize(a, b); this.soft.setSize(a, b); this.glow.setSize(c, d); if (this.fine) { this.occ.setSize(a, b); this.occ2.setSize(a, b); } u.px.value.set(1 / w, 1 / h); u.hx.value.set(1 / a, 1 / b); u.gx.value.set(c, d); }
  // o: focus m, blur (part of the picture height), exposure, glow, vignette, grain, contrast, colour, warm lights, cool darks, shade [reach m, strength, furthest m]
  draw(scene, cam, o, out = null) {
    const { gl, u, main } = this; gl.setRenderTarget(main); gl.clear(); gl.render(scene, cam); if (o.also) o.also(main); this.develop(cam, o, out);
  }
  develop(cam, o, out = null) {
    const { gl, u } = this, B = o.blur ? o.blur * this.h / 2 : 0; u.uNF.value.set(cam.near, cam.far, 0, 0); u.uLens.value.set(o.focus || 10, o.blur ? o.far ?? 1 : 0, B, 0); grade(o); u.uTime.value = o.still ? 0 : (u.uTime.value + 7.3) % 97; u.uInv.value.copy(cam.projectionMatrixInverse);
    this.pHalf.draw(gl, this.half); if (B > .8) this.pSoft.draw(gl, this.soft); else u.uLens.value.z = 0; this.pGlow.draw(gl, this.glow);
    u.uAOk.value = 0; if (this.fine && o.shade) { u.uAO.value.set(o.shade[0], o.shade[1], cam.projectionMatrix.elements[5] * this.h / 4, o.shade[2]); this.pOcc.draw(gl, this.occ); this.pOcc2.draw(gl, this.occ2); u.uAOk.value = 1; } this.pEnd.draw(gl, out);
  }
  // a still photograph: many exposures, each with the sun, the lens and the picture moved a hair
  photo(scene, cam, o, n = 64, before = () => {}, out = null) {
    const { gl, u, main } = this, sum = this.sum ||= new T.WebGLRenderTarget(this.w, this.h, { type: T.FloatType, depthBuffer: false }); sum.setSize(this.w, this.h); const add = new Pass('uniform sampler2D t; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(80.))*k,1.); }', { t: { value: main.texture }, k: { value: 1 / n } }, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
    const P = cam.projectionMatrix.clone(), M = cam.position.clone(), X = new T.Vector3(), Y = new T.Vector3(); X.setFromMatrixColumn(cam.matrixWorld, 0); Y.setFromMatrixColumn(cam.matrixWorld, 1); const F = o.focus || 10, lens = o.blur ? o.blur * (o.far ?? 1) * 2 * F / P.elements[5] : 0; gl.setRenderTarget(sum); gl.setClearColor(0, 0); gl.clear();
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / n) * lens, x = Math.cos(a) * r, y = Math.sin(a) * r, jx = (i * .7548777) % 1 - .5, jy = (i * .5698403) % 1 - .5; before(i, n); cam.position.copy(M).addScaledVector(X, x).addScaledVector(Y, y); cam.updateMatrixWorld(); const e = cam.projectionMatrix.copy(P).elements; e[8] += -x * e[0] / F + 2 * jx / this.w; e[9] += -y * e[5] / F + 2 * jy / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); gl.setRenderTarget(main); gl.clear(); gl.render(scene, cam); if (o.also) o.also(main); add.draw(gl, sum); }
    cam.position.copy(M); cam.updateMatrixWorld(); cam.projectionMatrix.copy(P); cam.projectionMatrixInverse.copy(P).invert(); add.dispose(); gl.setRenderTarget(main); gl.clear(); gl.render(scene, cam); const t = u.t.value; u.t.value = sum.texture; this.develop(cam, { ...o, blur: 0, still: true }, out); u.t.value = t;
  }
  dispose() { for (const t of [this.main, this.half, this.soft, this.glow, this.occ, this.occ2, this.sum]) t?.dispose(); }
}
