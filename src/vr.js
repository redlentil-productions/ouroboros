/* ---------- VR mockups ----------
   Only in the test page at /vr/ (see build.py). It runs inside the game's own script, so it can use S, scene, step() and so on.
   The game world keeps its size; `rig`, the frame the headset lives in, is scaled up instead. `k` is world units per metre. */
const VR=(()=>{
const rig=new T.Group(),eye=new T.PerspectiveCamera(75,1,.05,1500);scene.add(rig);rig.add(eye);rig.visible=false;
const VIEW={
  table:{tilt:s=>s?.3:.5,size:r=>flat?30+13*r:22+13*r,ahead:.95,down:.5,sick:0},      // a globe or a table in front of you
  ride:{tilt:()=>0,size:r=>.9+1.1*r,back:r=>4.4+5.4*r,up:r=>2+4.1*r,sick:1}             // just behind the snake
};
/* Ways to steer on the tabletop; A flips through them. `lock`: the table turns so that the snake always heads away from you. */
const STEERS=[
  {name:'Turn your head, or use the stick',how:'head',lock:true,say:'Turn your head to turn the snake, or use the stick',flatName:'Turn with the stick',flatSay:'Stick: turn the snake left or right'},   // on the flat levels the head does nothing
  {name:'Follows the beam',how:'beam',say:'Point the beam where the snake should go'}
];
const o={on:false,view:'table',steer:0,zoom:{table:1,ride:1},preview:false};
let session=null,home=null,yaw=0,signYaw=0,spun=0,tell=0,k=0,snap=true,black=0,blur_=0,said='',menuSaid='',wasStage=-1;
const head={p:V(0,1.6,0),q:new T.Quaternion()},F=V(0,0,1),C=V(0,0,1),N0=V(0,1,0),P=V(),U=V(),A=V(),a=V(),b=V(),c=V(),spot=V(),ray=V(),m4=new T.Matrix4(),qa=new T.Quaternion(),qb=new T.Quaternion();

/* sky, and a mask for fades and for narrowing the view while you turn */
const shade=(vars,frag,more)=>new T.ShaderMaterial({uniforms:vars,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;'+frag,side:T.BackSide,depthTest:false,depthWrite:false,fog:false,...more});
const skyMat=shade({night:{value:0},lamp:{value:1}},'uniform float night,lamp;void main(){float y=normalize(d).y;vec3 day=mix(mix(vec3(1.,.94,.72),vec3(.66,.92,.85),smoothstep(-.25,.15,y)),vec3(.21,.72,.79),smoothstep(.1,.9,y));vec3 dark=mix(vec3(.027,.04,.11),vec3(.09,.13,.3),smoothstep(-.7,.5,y)*(1.-smoothstep(.4,1.,y)));gl_FragColor=vec4(mix(day,dark,night)*lamp,1.);}');
const dome=new T.Mesh(new T.SphereGeometry(60,32,20),skyMat);dome.renderOrder=-100;
const maskMat=shade({black:{value:0},near:{value:0}},'uniform float black,near;void main(){float a=acos(clamp(-normalize(d).z,-1.,1.));gl_FragColor=vec4(0.,0.,.01,max(black,near*smoothstep(.45,.85,a)));}',{transparent:true});
const mask=new T.Mesh(new T.SphereGeometry(.5,32,24),maskMat);mask.renderOrder=900;
rig.add(dome,mask);
const ring=new T.Group();for(const [w,z,col] of [[.009,0,'#3a1420'],[.005,.0005,'#ffcf3f']]){const m=new T.Mesh(new T.RingGeometry(.03-w,.03+w,36),new T.MeshBasicMaterial({color:col,depthTest:false,depthWrite:false,fog:false,transparent:true}));m.renderOrder=950+z*1000;ring.add(m)}
rig.add(ring);
// the beam, one metre long and stretched to fit, and a small wand in the hand that points it
const beam=new T.Mesh(new T.CylinderGeometry(.0018,.0032,1,8,1,true).translate(0,.5,0).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffcf3f',transparent:true,opacity:.75,depthTest:false,depthWrite:false,fog:false}));beam.renderOrder=940;
const wand=new T.Mesh(new T.CylinderGeometry(.009,.014,.11,12).translate(0,-.055,0).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ff5a3c',fog:false}));
rig.add(beam,wand);
const hand={p:V(),q:new T.Quaternion(),side:'right',on:false};

/* signs: canvases on flat panels */
function sign(w,h,wide){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  const mesh=new T.Mesh(new T.PlaneGeometry(wide,wide*h/w),new T.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,fog:false}));mesh.renderOrder=1000;rig.add(mesh);
  return{cv,g:cv.getContext('2d'),tex,mesh};
}
const info=sign(1024,300,1),card=sign(1024,720,1.15),chart=sign(300,300,.42);
const box_=(g,x,y,w,h,r,fill)=>{g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
function wrap(g,text,x,y,w,line){let l='';for(const t of text.split(' ')){if(g.measureText(l+t).width>w&&l){g.fillText(l.trim(),x,y);y+=line;l=''}l+=t+' '}g.fillText(l.trim(),x,y);return y+line}
function signs(){
  const open=!$('menu').hidden,t=toastT>0?$('toast').textContent:'';
  info.mesh.visible=!open;card.mesh.visible=open;chart.mesh.visible=!open&&flat&&!$('map').hidden;
  if(chart.mesh.visible&&mapT>=.09){chart.g.clearRect(0,0,300,300);chart.g.drawImage($('map'),0,0,300,300);chart.tex.needsUpdate=true}
  if(open){
    const say=$('title').textContent+'|'+$('msg').textContent+'|'+$('go').textContent+o.view+o.steer+flat;if(say===menuSaid)return;menuSaid=say;
    const g=card.g;g.clearRect(0,0,1024,720);box_(g,8,8,1008,704,48,'#fff4d6');g.textAlign='center';g.fillStyle='#ff5232';g.font="76px 'Titan One',sans-serif";g.fillText($('title').textContent,512,112);
    g.fillStyle='#3a1420';g.font='700 36px Nunito,sans-serif';wrap(g,$('msg').textContent,512,176,900,46);
    box_(g,152,350,720,84,30,'#ff5a3c');g.fillStyle='#fff';g.font="42px 'Titan One',sans-serif";g.fillText('Trigger: '+$('go').textContent,512,407);
    g.fillStyle='#3a1420';g.font='700 33px Nunito,sans-serif';
    [byLook()?'Look where you want to go. Stick: turn the view':flat&&STEERS[o.steer].flatSay||STEERS[o.steer].say,o.view=='ride'?'Trigger or A: hop     X: pause':'Trigger: hop     X: pause     A: change steering','B or Y: swap between tabletop and behind the snake',byLook()?'Hold grip: look around without steering. Add the stick: size':'Hold grip and push the stick up or down: change the size','Click the stick: put everything back in front of you'].forEach((s,i)=>g.fillText(s,512,482+i*50));
    card.tex.needsUpdate=true;return}
  const say=[$('count').textContent,$('len').textContent,t,$('goals').textContent,[...$('goals').children].map(e=>e.className).join(),$('bar').firstChild.style.width].join('|');if(say===said)return;said=say;
  const g=info.g;g.clearRect(0,0,1024,300);g.textAlign='center';g.lineJoin='round';
  const ink=(s,x,y,font,fill,w)=>{g.font=font;g.lineWidth=w;g.strokeStyle='#3a1420';g.strokeText(s,x,y);g.fillStyle=fill;g.fillText(s,x,y)};
  if(t){let z=62;g.font="62px 'Titan One',sans-serif";z*=min(1,970/g.measureText(t).width);ink(t,512,78,z+"px 'Titan One',sans-serif",'#ffcf3f',14)}
  box_(g,152,120,720,74,34,'#3a1420e6');g.fillStyle='#fff4d6';g.font='900 42px Nunito,sans-serif';g.fillText($('count').textContent+'   '+$('len').textContent,512,171);
  const list=[...$('goals').children];g.font='900 32px Nunito,sans-serif';const wide=list.map(e=>g.measureText(e.textContent).width+26);let rows=[[]],w=0;
  list.forEach((e,i)=>{if(w+wide[i]>1000){rows.push([]);w=0}rows[rows.length-1].push(i);w+=wide[i]});
  rows.slice(0,2).forEach((row,j)=>{let x=512-row.reduce((s,i)=>s+wide[i],0)/2;for(const i of row){const e=list[i];ink(e.textContent,x+wide[i]/2,238+j*42,'900 32px Nunito,sans-serif',e.className=='done'?'#8fe07a':e.className=='fits'?'#ffcf3f':'#fff4d6',7);x+=wide[i]}});
  info.tex.needsUpdate=true;
}

/* ---------- where you are ---------- */
/* Which way the head faces in the room. Looking down at the snake, the top of the head points forward, so that counts too. */
function facing(){a.set(0,0,-1).applyQuaternion(head.q);b.set(0,1,0).applyQuaternion(head.q);a.addScaledVector(b,-a.y);return Math.hypot(a.x,a.z)<.1?yaw:Math.atan2(-a.x,-a.z)}
const byLook=()=>!!session&&o.view=='ride';                       // behind the snake, it goes where you look
function centre(){home=head.p.clone();yaw=signYaw=facing();snap=true}   // take the way the head faces now as straight ahead
const basis=(up,fwd,out)=>{b.crossVectors(fwd,up);c.copy(fwd).negate();return out.setFromRotationMatrix(m4.makeBasis(b,up,c))};
function place(dt){
  const v=VIEW[o.view],r=S.showR,want=v.size(r)*o.zoom[o.view];
  if(wasStage!==stage){tell=flat&&STEERS[o.steer].flatName&&o.view=='table'?4:0}
  if(tell>0&&mode=='play'&&(tell-=dt)<=0)toast('Out here, turn with the stick',3);
  if(wasStage!==stage||!camReady){wasStage=stage;snap=true;camReady=true}
  U.copy(S.u);
  // F is the room's own "straight ahead": carried along as the globe rolls, never turned by the snake's steering
  if(snap&&byLook())yaw=signYaw=facing();                          // whichever way you face is the way the snake sets off
  if(snap){F.copy(S.f);C.copy(S.f);k=want}
  else if(!flat)F.applyQuaternion(qa.setFromUnitVectors(N0,U));
  tangent(F,S.n);N0.copy(U);C.lerp(S.f,min(1,dt*(o.view=='table'?8:byLook()?2.6:2)));tangent(C,S.n);k+=(want-k)*min(1,dt*1.5);snap=false;
  const tilt=v.tilt(flat),fwd=(o.view=='table'?!STEERS[o.steer].lock:byLook())?F:C;
  raise(P.copy(S.n),(mode=='launch'?S.h*.55:0)+ride(r)-r*.85);
  if(v.back){const near=.6+.4*o.zoom.ride;P.addScaledVector(U,v.up(r)*near).addScaledVector(C,-v.back(r)*near)}
  a.set(0,cos(tilt),sin(tilt)).applyAxisAngle(UP,yaw);A.set(0,sin(tilt),-cos(tilt)).applyAxisAngle(UP,yaw);
  basis(U,fwd,qa);basis(a.clone(),A.clone(),qb);rig.quaternion.copy(qa).multiply(qb.invert());
  A.copy(home);if(v.ahead){a.set(0,-v.down,-v.ahead).applyAxisAngle(UP,yaw);A.add(a)}
  rig.position.copy(P).sub(a.copy(A).multiplyScalar(k).applyQuaternion(rig.quaternion));rig.scale.setScalar(k);
  // signs stay put in front of you
  if(byLook()){const d=facing()-signYaw;signYaw+=Math.atan2(sin(d),cos(d))*min(1,dt*2.2)}else signYaw=yaw;      // or drift round after you, when you steer by looking
  const at=(s,x,y,z)=>{s.mesh.position.set(x,y,z).applyAxisAngle(UP,signYaw).add(home);s.mesh.quaternion.setFromAxisAngle(UP,signYaw);if(x)s.mesh.rotateY(-Math.atan2(x,-z))};
  if(o.view=='table'){at(info,0,0,-1.75);at(chart,-1.1,-.12,-1.5)}else{at(info,0,.01,-2.3);at(chart,-1.2,-.08,-2)}
  info.mesh.scale.setScalar(o.view=='table'?1.3:1.5);at(card,0,-.02,-1.5);
  dome.position.copy(head.p);mask.position.copy(head.p);mask.quaternion.copy(head.q);
}
/* Fog, glow and specks of dust are worked out in metres from the eye, so they shrink with the scale. Undone when you leave. */
function fit(){
  const table=o.view=='table',fog=stage&&STAGES[stage].fog||[R*.85,R*2.7];
  if(scene.fog){if(!flat&&table){const d=R/k*.5+1;scene.fog.near=d;scene.fog.far=d+R*1.7/k}else if(table){scene.fog.near=3;scene.fog.far=11}else{scene.fog.near=fog[0]/k;scene.fog.far=fog[1]/k}}
  for(const it of items)if(it.sun&&it.mesh.children[0])it.mesh.children[0].scale.setScalar(SUN_SIZE*5/k);
  dust.material.size=.16/k;dust.visible=!!stage&&!table;stars.material.size=3;
  a.copy(head.p);rig.updateMatrixWorld();stars.position.copy(rig.localToWorld(a));if(table)stars.quaternion.copy(rig.quaternion);else stars.quaternion.identity();
  skyMat.uniforms.night.value=night;skyMat.uniforms.lamp.value=lamp;
  const e=stars.position,horizon=flat||stage?-2:R/e.length();                    // on the Earth, skip whatever the planet hides
  for(const it of items){const m=it.mesh;if(it.out||it.eat!==undefined)continue;const d=m.position.distanceTo(e);
    m.visible=(horizon<0||m.position.dot(e)/e.length()>R*horizon-it.k.size*2.6-1)&&(table||it.sun||d>it.k.size*1.5);
    if(m.castShadow!==!stage)m.castShadow=!stage}
}
function tidy(){
  o.on=false;rig.visible=false;document.body.classList.remove('vr');const s=STAGES[stage];if(scene.fog)[scene.fog.near,scene.fog.far]=s.fog||[R*.85,R*2.7];
  for(const it of items){if(!it.out)it.mesh.visible=true;if(it.sun&&it.mesh.children[0])it.mesh.children[0].scale.setScalar(SUN_SIZE*5)}
  dust.material.size=.16;dust.visible=!!stage;stars.material.size=2.2;stars.quaternion.identity();key.l=key.r=0;camReady=false;resize();
}

/* ---------- controllers ---------- */
const held=new Map();
function controls(dt){
  if(!session){steer(0,0,0);return}
  let x=0,y=0,grip=0;
  for(const s of session.inputSources){const g=s.gamepad;if(!g)continue;const was=held.get(s.handedness)||[],now=g.buttons.map(b=>b.pressed);held.set(s.handedness,now);
    const hit=i=>now[i]&&!was[i],ax=g.axes.length>3?[g.axes[2],g.axes[3]]:[g.axes[0]||0,g.axes[1]||0];
    if(Math.hypot(...ax)>Math.hypot(x,y)){x=ax[0];y=ax[1]}
    if(now[1])grip=1;
    if(hit(3))centre();
    if(hit(5))swap();
    const menu=!$('menu').hidden;
    if(hit(0)||hit(4)&&s.handedness!='left'){if(menu)$('go').click();else if(hit(4)&&o.view=='table')next();else hop()}
    else if(hit(4)){if(menu)$('go').click();else pause()}}
  steer(x,y,grip,dt);
}
const aside=()=>{const t=facing()-yaw;return Math.atan2(sin(t),cos(t))};        // how far the head is turned from straight ahead, left positive
function aim(){                                                  // where the beam meets the globe or the disc; `ray` is its direction either way
  rig.localToWorld(spot.copy(hand.p));ray.set(0,0,-1).applyQuaternion(hand.q).applyQuaternion(rig.quaternion);let t;
  if(flat)t=ray.y<-.01?-spot.y/ray.y:-1;else{const m=spot.dot(ray),q=m*m-spot.lengthSq()+R*R;t=q>0?-m-Math.sqrt(q):-1}
  if(t<=0||t>k*9)return false;spot.addScaledVector(ray,t);return true;
}
function point(frame){                                           // the hand that last pressed something holds the beam
  let found=null;
  for(const s of session.inputSources){if(!s.targetRaySpace||s.targetRayMode!='tracked-pointer')continue;
    if(s.gamepad&&s.gamepad.buttons.some(b=>b.pressed))hand.side=s.handedness;
    if(!found||s.handedness==hand.side)found=s}
  const p=found&&frame.getPose(found.targetRaySpace,ren.xr.getReferenceSpace());
  hand.on=!!p;if(p){hand.p.copy(p.transform.position);hand.q.copy(p.transform.orientation)}
}
function steer(x,y,grip,dt){
  spun=0;
  if(grip){if(abs(y)>.25)o.zoom[o.view]=clamp(o.zoom[o.view]*exp(y*dt*1.1),.4,2.5);key.l=key.r=0;return}
  if(!session)return;
  let turn=0;
  if(byLook()){
    if(mode!='play'){key.l=key.r=0;return}
    if(abs(x)>.2){spun=x;F.applyAxisAngle(U,-x*1.5*dt)}            // the stick turns the room, for when you cannot turn any further yourself
    const t=facing()-yaw;a.copy(F).applyAxisAngle(U,t);b.crossVectors(S.f,a);const off=Math.atan2(b.dot(U),S.f.dot(a));turn=abs(off)<.04?0:clamp(off*2.5,-1,1);
  }else{
    const how=STEERS[o.steer].how,toward=()=>{b.crossVectors(S.f,a);return clamp(Math.atan2(b.dot(U),S.f.dot(a))*2.5,-1,1)};
    if(abs(x)>.15){turn=-x;if(STEERS[o.steer].lock&&mode=='play')spun=x}                                    // the stick always turns it, whatever else does
    else if(how=='head'){if(!flat){const t=aside();turn=Math.sign(t)*clamp((abs(t)-.09)/.45,0,1)}}   // straight on within 5 degrees, hardest at 30
    else if(hand.on){
      const hit=aim();if(hit)a.copy(spot).sub(raise(c.copy(S.n),0));else a.copy(ray);   // pointing past the edge: that way
      a.addScaledVector(U,-a.dot(U));if(!hit||a.length()/k>.07)turn=toward();              // pointing right at its head: straight on
    }
  }
  key.l=max(0,turn);key.r=max(0,-turn);
}
function next(){o.steer=(o.steer+1)%STEERS.length;black=1;snap=true;toast('Steering: '+(flat&&STEERS[o.steer].flatName||STEERS[o.steer].name),3)}
function swap(){o.view=o.view=='table'?'ride':'table';black=1;snap=true;if(session)yaw=signYaw=facing();document.body.classList.toggle('ride',o.view=='ride')}

/* ---------- every frame ---------- */
o.input=(dt,frame)=>{
  if(!o.on)return;
  if(session){const p=frame&&frame.getViewerPose(ren.xr.getReferenceSpace());if(p){const t=p.transform;head.p.copy(t.position);head.q.copy(t.orientation);if(!home)centre()}if(frame)point(frame)}
  else if(!home){head.p.set(0,1.6,0);home=head.p.clone();yaw=0;snap=true}
  if(home)controls(dt);
};
o.render=dt=>{
  if(!home){ren.render(scene,cam);return}
  const was=a.copy(C).clone();place(dt);fit();signs();
  const shine=!!session&&hand.on&&o.view=='table'&&STEERS[o.steer].how=='beam'&&mode=='play';
  ring.visible=shine&&aim();beam.visible=wand.visible=shine;
  if(shine){beam.position.copy(hand.p);beam.quaternion.copy(hand.q);beam.scale.z=ring.visible?rig.worldToLocal(a.copy(spot)).distanceTo(hand.p):4;wand.position.copy(hand.p);wand.quaternion.copy(hand.q)}
  if(ring.visible){ring.quaternion.copy(rig.quaternion).invert().multiply(qa.setFromUnitVectors(a.set(0,0,1),flat?UP:b.copy(spot).normalize()));ring.position.copy(rig.worldToLocal(spot))}

  const v=VIEW[o.view],turning=byLook()?abs(spun)*1.2+was.angleTo(C)/max(dt,.004)*.25:was.angleTo(C)/max(dt,.004);
  const dark=v.sick?mode=='menu'?0:.25+turning*.9+(mode=='launch'?1:0):spun?.25+abs(spun)*1.08:0;   // on the tabletop, only while the stick spins the table; never for turning your head
  blur_+=(min(dark,.96)-blur_)*min(1,dt*4);
  black=max(0,black-dt*2.5);maskMat.uniforms.near.value=blur_;
  const veil=+$('veil').style.opacity||0;o.veil=(o.veil||0)+(veil-(o.veil||0))*min(1,dt*7);maskMat.uniforms.black.value=max(black,o.veil);
  if(!session){eye.position.copy(head.p);eye.quaternion.copy(head.q.setFromAxisAngle(X.set(1,0,0),o.view=='table'?-.34:-.2));eye.aspect=innerWidth/innerHeight;eye.fov=eye.aspect<1?85:65;eye.updateProjectionMatrix()}
  ren.render(scene,eye);
};
/* three.js mixes metres and world units when it works out what both eyes can see, and hides near things. Give it a plain wide view instead. */
if(!LOW){
  ren.xr.enabled=true;ren.xr.setFoveation(1);const update=ren.xr.updateCamera;
  ren.xr.updateCamera=cm=>{update(cm);const x=ren.xr.getCamera();if(x.cameras.length<2)return;x.projectionMatrix.makePerspective(-.02,.02,.02,-.02,.01,1500,x.coordinateSystem);x.projectionMatrixInverse.copy(x.projectionMatrix).invert()};
}

/* ---------- getting in and out ---------- */
function begin(view){
  o.view=view;o.on=true;home=session?null:home;home=null;snap=true;black=1;said=menuSaid='';rig.visible=true;document.body.classList.add('vr');document.body.classList.toggle('ride',view=='ride');held.clear();
  ren.shadowMap.type=T.PCFShadowMap;
  if(mode!='paused'){resume=+document.querySelector('input[name=from]:checked').value;finale=null}
  start();
}
async function go(view){
  wake();$('vrsay').textContent='';
  try{
    const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});
    s.addEventListener('end',()=>{session=null;tidy();if(mode=='play')pause()});
    s.addEventListener('visibilitychange',()=>{if(s.visibilityState!='visible'&&mode=='play')pause()});
    ren.xr.setReferenceSpaceType('local-floor');
    try{await ren.xr.setSession(s)}catch{ren.xr.setReferenceSpaceType('local');await ren.xr.setSession(s)}
    session=s;const sp=ren.xr.getReferenceSpace();if(sp&&sp.addEventListener)sp.addEventListener('reset',()=>home=null);
    begin(view);
  }catch(e){$('vrsay').textContent='VR did not start: '+(e.message||e)}
}
o.leave=()=>{if(session)session.end();else{if(mode=='play')pause();tidy()}};
const real=(async()=>!LOW&&!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr').catch(()=>false))();
real.then(yes=>{
  $('vrsay').textContent=yes?'':LOW?'This browser has 3D graphics turned off, so the VR views cannot run here.':'No headset here. Open this page in the Quest’s own browser for real VR, or tap a view for a flat preview.';
  for(const [id,view] of [['vrtable','table'],['vrride','ride']]){$(id).disabled=LOW;$(id).onclick=()=>{if(yes)go(view);else begin(view)}}
});
$('vrswap').onclick=e=>{e.currentTarget.blur();swap()};$('vrnext').onclick=e=>{e.currentTarget.blur();next()};$('vrout').onclick=e=>{e.currentTarget.blur();o.leave()};
o.swap=swap;o.next=next;o.STEERS=STEERS;o.facing=facing;o.rig=rig;o.eye=eye;o.hand=hand;o.beam=beam;o.ring=ring;o.info=()=>({k,home,head,veil:o.veil,dark:blur_,session:!!session});
return o;
})();
