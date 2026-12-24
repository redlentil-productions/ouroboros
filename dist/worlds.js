/* Spacecraft built from simple shapes, and a colour for every direction (x, y, z) on each world. */
window.Worlds = (() => {
const {sin, cos, abs, floor, PI} = Math;
const CRAFT=({box,ball,cyl,cone})=>{
  const H=PI/2,two=f=>[-1,1].flatMap(f),W='#eef1f5',G='#aab4be',D='#20283a',B='#3f7be8',Y='#e3b23c',R='#e8482f';
  return {
    junk:[[box,'#b9c2cc',0,.42,0,.5,.1,.36,.4,.3,.5],[box,B,.12,.6,.1,.34,.04,.3,-.3,.2,.2],[cyl,W,-.15,.36,-.05,.09,.55,.09,1,0,.6]],
    satellite:[[box,W,0,.5,0,.34,.34,.5],...two(i=>[[box,B,i*.5,.5,0,.5,.04,.36]]),[cone,Y,0,.75,.1,.16,.2,.16,PI]],
    probe:[[box,Y,0,.8,0,.4,.4,.5],[cone,W,0,.8,.5,.5,.28,.5,-H],[cyl,G,0,.8,-.7,.04,1.1,.04,H],[box,W,0,.8,-1.15,.17],...two(i=>[[cyl,G,i*.5,.8,0,.03,.8,.03,0,0,H]])],
    relay:[[cyl,Y,0,.9,0,.34,.9,.34],...two(i=>[[box,B,i*.82,.9,0,.85,.05,.6],[box,W,i*.38,.9,0,.12,.1,.1]]),[cone,W,0,1.5,0,.48,.3,.48,PI],[ball,R,0,1.72,0,.07]],
    booster:[[cyl,W,0,1.1,-.1,.6,2.3,.6,H],[cyl,R,0,1.1,.55,.62,.3,.62,H],[cyl,D,0,1.1,1.06,.5,.05,.5,H],[cone,'#5b6470',0,1.1,-1.4,.55,.6,.55,H]],
    saucer:[[ball,'#b9c2cc',0,.8,0,1.2,.28,1.2],[ball,'#8ff0c8',0,1,0,.52,.46,.52],...[0,1,2,3,4,5].map(i=>[ball,'#ffcf3f',sin(i*PI/3)*.95,.86,cos(i*PI/3)*.95,.11])],
    capsule:[[cone,'#dfe5ea',0,1,.1,.88,1.4,.88,H],[cyl,'#8a5a3a',0,1,-.62,.9,.16,.9,H],[cyl,Y,0,1,.72,.24,.16,.24,H],...two(i=>[[ball,D,i*.3,1.36,.05,.14]])],
    telescope:[[cyl,'#cfd6dd',0,1.4,.1,.6,2.2,.6,H],[cyl,D,0,1.4,1.22,.52,.05,.52,H],[cyl,G,0,1.4,-1.05,.72,.8,.72,H],[box,'#cfd6dd',0,2.2,1.5,1.1,.06,1,-.9],...two(i=>[[box,B,i*1.12,1.4,0,.8,.05,1.9]])],
    lander:[[cyl,Y,0,1.1,0,1,.8,1],[box,'#dfe5ea',0,2,0,1.25,1.05,1.2],[box,D,.3,2.15,.62,.32,.28,.05],[box,D,-.3,2.15,.62,.32,.28,.05],[cone,'#5b6470',0,.5,0,.42,.6,.42],[cone,W,.35,2.75,0,.3,.2,.3,PI],
      ...two(x=>two(z=>[[cyl,G,x*1.05,.62,z*1.05,.06,1.35,.06,z*-.35,0,x*.35],[cyl,Y,x*1.28,.06,z*1.28,.26,.08,.26]]))],
    rocket:[[cyl,W,0,1.6,-.3,.75,2.9,.75,H],[cone,R,0,1.6,1.8,.75,1.3,.75,H],[cyl,R,0,1.6,-1.2,.78,.3,.78,H],[ball,'#7fd3ea',0,2.28,.6,.26],[cone,'#5b6470',0,1.6,-1.95,.6,.5,.6,H],[box,R,0,2.6,-1.4,.1,1,.9],...two(i=>[[box,R,i*.95,1.2,-1.4,1,.1,.9,0,0,i*-.5]])],
    shuttle:[[cyl,W,0,1.7,-.3,.8,3.2,.8,H],[ball,W,0,1.7,1.3,.8,.78,1.15],[ball,D,0,2.28,1.6,.45,.3,.5],[box,W,0,1.3,-.9,3.9,.12,1.5],[box,D,0,1.2,-.9,3.7,.1,1.5],[box,D,0,1.02,.3,1.3,.12,2.6],[box,W,0,2.8,-1.55,.12,1.3,.85,-.35],...two(i=>[[cone,'#5b6470',i*.38,1.8,-2.05,.36,.5,.36,H]])],
    station:[[box,G,0,2,0,5,.2,.2],[cyl,W,0,2,0,.5,3.2,.5,H],[cyl,'#dfe5ea',0,2,.55,.42,2.1,.42,0,0,H],[ball,W,0,2,1.6,.5],[ball,G,0,2,-1.6,.5],[cyl,Y,0,2.6,0,.3,.6,.3],...two(i=>[1.5,2.25].flatMap(x=>two(z=>[[box,x>2?B:'#d99a35',i*x,2,z*1.05,.62,.05,1.6]])))]
  };
};
const bumps=(x,y,z,f=6)=>sin(x*f+1)*cos(y*f*.9)+sin(z*f*1.1+x*f*.4)*.8;
const near3=(x,y,z,a,b,c)=>x*a+y*b+z*c;
const PAINT={
  europa:(x,y,z)=>abs(sin(x*7+y*3+sin(z*5)))<.16?'#b5795a':'#f3ece0',
  moon:(x,y,z)=>bumps(x,y,z,5)>.75?'#8f949c':'#d3d6da',
  io:(x,y,z)=>bumps(x,y,z,8)>1?'#c9582a':bumps(x,y,z,4)>.3?'#f0c648':'#f7e07c',
  titan:(x,y,z)=>y>.75?'#d98a34':abs(y)<.18?'#f2b75c':'#e8a245',
  ganymede:(x,y,z)=>bumps(x,y,z,4)>.35?'#7f6f62':y>.8?'#eee6da':'#b9a896',
  pluto:(x,y,z)=>near3(x,y,z,.35,.35,.87)>.84?'#fff3e2':bumps(x,y,z,4)>.6?'#8a5a43':'#d9b494',
  callisto:(x,y,z)=>bumps(x,y,z,10)>.9?'#d8d2c4':'#6f6559',
  enceladus:(x,y,z)=>abs(sin(x*6-y*4))<.13?'#9fd4e6':'#f7fbfd',
  rhea:(x,y,z)=>bumps(x,y,z,7)>.7?'#a9a7a4':'#cfccc6',
  iapetus:(x,y,z)=>x>.1?'#4a3b31':'#ded6c8',
  miranda:(x,y,z)=>abs(sin(x*9+y*5))<.25?'#8c97a0':'#c3ccd2',
  titania:(x,y,z)=>bumps(x,y,z,6)>.7?'#8f827b':'#bcaea5',
  triton:(x,y,z)=>y<-.1?'#f3d9d2':bumps(x,y,z,8)>.5?'#b9c7c9':'#d9e3e2',
  charon:(x,y,z)=>y>.72?'#8f5a4a':'#b3aeab',
  mercury:(x,y,z)=>bumps(x,y,z,8)>.8?'#77706c':'#a9a09a',
  mars:(x,y,z)=>abs(y)>.88?'#fff4ea':bumps(x,y,z,4)>.6?'#a8452a':'#d9683c',
  venus:(x,y,z)=>sin(y*9+sin(x*4)*1.4)>.35?'#f8e4b0':'#e8c078',
  earth:(x,y,z)=>abs(y)>.87?'#ffffff':bumps(x,y,z,4)>.35?(abs(y)<.3?'#4ea54a':'#79b554'):sin(x*9+z*6)*cos(y*11)>.8?'#e6f4ff':'#2f7fd6',
  neptune:(x,y,z)=>near3(x,y,z,.75,-.3,.6)>.95?'#1b3aa0':sin(y*8)>.7?'#6f9bff':'#3f6cf0',
  uranus:(x,y,z)=>y>.7?'#dffaf8':'#a4e6e6',
  saturn:(x,y,z)=>['#f0d9a0','#e3c27f','#f6e7bd','#d9b470'][floor((y+1)*5)%4],
  jupiter:(x,y,z)=>near3(x,y,z,.62,-.36,.7)>.955?'#d2492a':['#f3dfc3','#c98f62','#efd2aa','#b8734a','#f8ecd9'][floor((y+1)*5.5+sin(x*6)*.12)%5],
  sun:(x,y,z)=>bumps(x,y,z,6)>.9?'#ff9d1e':bumps(x,y,z,9)>.4?'#ffd23a':'#ffe667'
};
return {bumps, PAINT, CRAFT};
})();
