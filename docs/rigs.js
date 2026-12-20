// Each actor owns its skeleton, timing and key poses. The stage origin is
// (20,35). An ankle at local y=20 puts the bottom of its boot on row 57.
// Key columns: index, pelvis XY, face XY, grip XY, degrees, free hand XY,
// back ankle XY, front ankle XY, crest stamp, cape stamp. Angles are unwrapped.
const characterRigs = (() => {
  const actors = {
    knight:knightRig, skeleton:skeletonRig, ranger:rangerRig, oni:oniRig, rogue:rogueRig
  };
  const round=Math.round;
  const add=([x,y],[u,v])=>[x+u,y+v];
  const at=(pos,x,y)=>[pos[0]+x,pos[1]+y];
  function sample(track,i) {
    // The drawing and cloth indices are stepped. Interpolate the joint targets
    // on the pixel grid, then bend limbs to reach them, never blend sprite art.
    const keys=track.keys;
    const end=keys.findIndex(row=>row[0]>=i), b=keys[end];
    if(b[0]===i) return b;
    const a=keys[end-1], t=(i-a[0])/(b[0]-a[0]);
    return a.map((n,k)=>k>=14?n:round(n+(b[k]-n)*t));
  }
  // Circle intersection for a planar two-link chain. Use the projected lengths
  // in compressed poses: the depth axis absorbs foreshortening. Planted feet
  // and hand targets are authoritative even when an artist exaggerates reach.
  function bend([ax,ay],[bx,by],[upper,lower],side) {
    const dx=bx-ax, dy=by-ay, d=Math.hypot(dx,dy);
    if(d===0) return [ax,ay+round(upper*.65)];
    const reach=upper+lower;
    const scale=Math.max(.55,Math.min(1,d/(reach*.77)));
    const u=upper*scale, l=lower*scale;
    const along=d>=reach?d*upper/reach:Math.max(0,Math.min(d,(d*d+u*u-l*l)/(2*d)));
    const normal=side*Math.sqrt(Math.max(0,u*u-along*along));
    return [round(ax+(dx*along-dy*normal)/d),round(ay+(dy*along+dx*normal)/d)];
  }
  function arm(base,grip,lengths) {
    const [x,y]=bend(base,grip,lengths,1);
    // A bracing elbow should rest above the floor, including its ink outline.
    return [x,Math.min(y,20)];
  }
  function leg(pelvis,offset,ankle,lengths) {
    const start=at(pelvis,offset,0);
    const [x,y]=bend(start,ankle,lengths,-1);
    return [x,Math.min(y,ankle[1]+1),...ankle];
  }
  function pose(c,i,edit,contacts,nativeWeapon) {
    const actor=actors[c.skin], bones=actor.bones, track=actor.tracks[c.motion];
    const [,px,py,hx,hy,gx,gy,angle,fx,fy,rx,ry,tx,ty,crest,cape]=sample(track,i);
    const hip=[px+(edit.px||0),py+(edit.py||0)];
    const face=[hx+(edit.hx||0),hy+(edit.hy||0)];
    const lean=round((face[0]-hip[0]-1)*.35);
    const shoulder=at(add(hip,bones.shoulder),lean,0);
    const farShoulder=at(add(hip,bones.other),lean,0);
    const far=[fx+(edit.fx||0),fy+(edit.fy||0)];
    const rear=[rx+(edit.rx||0),Math.min(20,ry+(edit.ry||0))];
    const front=[tx+(edit.tx||0),Math.min(20,ty+(edit.ty||0))];
    const p={
      ms:track.ms[i],x:0,y:0,hip:at(hip,-13,-17),head:at(face,-14,-8),
      arm:shoulder,far,farShoulder,farElbow:arm(farShoulder,far,bones.arm),
      hand:[gx,gy],angle,crest,cape,lean:lean>0,phase:0,bones,
      rear:leg(hip,bones.hips[0],rear,bones.leg),
      front:leg(hip,bones.hips[1],front,bones.leg)
    };
    // Weapon weight changes anticipation and braking. Retarget only the grip
    // near contact, keeping the character's gait and authored body mechanics.
    const weights={sword:1,axe:1.15,hammer:1.32,spear:1.03,dagger:.8};
    if(contacts.length) {
      const strike=contacts.reduce((a,b)=>Math.abs(i-b)<Math.abs(i-a)?b:a);
      const beat=i-strike;
      if(beat>=-3 && beat<=1) p.phase=contacts.indexOf(strike)+1;
      if(c.weapon!==nativeWeapon) {
        const ratio=weights[c.weapon]/weights[nativeWeapon];
        p.ms*=1+(ratio-1)*(beat===0 || beat===-4 ? 1.4 : beat===-1 ? .35 : .85);
        const tension=Math.max(0,1-Math.abs(beat)/4);
        const bias={sword:[0,0,0],axe:[-1,-2,6],hammer:[-2,-3,10],spear:[2,-1,0],dagger:[1,1,-7]};
        const [x,y,tilt]=bias[c.weapon];
        p.hand=at(p.hand,round(x*tension),round(y*tension));
        p.angle+=round(tilt*tension);
        if(c.weapon==="spear") {
          // Choose the nearest whole turn to avoid a reverse spin at contact.
          p.angle+=round((360*round(angle/360)-angle)*tension);
        }
      }
    } else if(c.weapon!==nativeWeapon) {
      const weight=weights[c.weapon]-weights[nativeWeapon];
      p.angle+=round(weight*22);
      p.hand[1]+=round(weight*3);
    }
    return p;
  }
  function finishArm(p) {
    // Solve last, including edits and collision correction at the blade tip.
    const [sx,sy]=p.arm;
    p.arm=[sx,sy,...arm([sx,sy],p.hand,p.bones.arm)];
  }
  return {actors,pose,finishArm};
})();
