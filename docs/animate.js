// Single drawings stay on the pixel grid. Cut out the head, gloves, boots
// and trailing cloth once; redraw the articulated joints underneath each pose.
const customMotion = (() => {
  const metadata = new WeakMap();
  const parts = ["head","hip","hand","backHand","foot","backFoot"];
  const round = Math.round;
  const clamp = (n,a,b) => Math.max(a,Math.min(n,b));
  const add = ([x,y],dx,dy) => [x+round(dx),y+round(dy)];
  const rad = a => a * Math.PI / 180;
  const extent = xs => [Math.min(...xs),Math.max(...xs)];

  function inspect(doc) {
    const rows = doc?.frames?.[0]?.rows;
    if(!Array.isArray(rows) || !rows.length || rows.length>128 ||
       typeof rows[0]!=="string" || !rows[0].length || rows[0].length>128)
      throw Error("가로와 세로가 1~128px인 그림 한 장을 선택하세요.");
    const pixels=[], lines=[];
    rows.forEach((row,y)=>{
      if(typeof row!=="string" || row.length!==rows[0].length)
        throw Error("그림의 행 길이를 확인하세요.");
      const line=[];
      for(let x=0;x<row.length;x++) {
        const k=row[x];
        if(k===".") continue;
        if(!doc.palette || !Object.hasOwn(doc.palette,k) || !/^[A-Za-z0-9]$/.test(k) ||
           !/^#[0-9a-f]{6}$/i.test(doc.palette[k])) throw Error("그림의 색상표를 확인하세요.");
        pixels.push([x,y,k]);
        line.push(x);
      }
      lines.push(line);
    });
    if(!pixels.length) throw Error("빈 그림이에요. 먼저 캐릭터를 그리거나 불러오세요.");
    const [left,right]=extent(pixels.map(p=>p[0]));
    const [top,bottom]=extent(pixels.map(p=>p[1]));
    return {pixels,lines,rows,left,right,top,bottom,size:bottom-top+1,width:rows[0].length,height:rows.length};
  }

  function anchors(s) {
    const {left,right,top,bottom,lines,size,pixels}=s;
    const level=t=>clamp(round(top+t*(size-1)),top,bottom);
    // A broad central run is a better guide than the outer bounds when
    // a long scarf, hair or a floating particle pulls the silhouette sideways.
    const face=lines.slice(level(.22),level(.46)+1).flat().sort((a,b)=>a-b);
    const center=face.length?face[Math.floor(face.length/2)]:(left+right)/2;
    const floor=lines.slice(level(.93),bottom+1).flat();
    const [lo,hi]=extent(floor);
    const mid=round(((lo+hi)/2)*.7+center*.3);
    function snap(x,y) {
      let best=Infinity, result;
      for(const [u,v] of pixels) {
        const d=(u-x)**2+1.8*(v-y)**2;
        if(d<best) {best=d; result=[u,v];}
      }
      return result;
    }
    // Look for a neck silhouette between chin and shoulders.
    let neck=level(.54), best=Infinity;
    for(let y=level(.43);y<=level(.61);y++) {
      const count=lines[y].filter(x=>Math.abs(x-center)<=size*.33).length;
      const score=count+.7*Math.abs(y-level(.54));
      if(count && score<best) {best=score;neck=y;}
    }
    const palmY=level(.75);
    const side=lines.slice(level(.63),level(.80)+1).flat();
    const advance=side.length ? Math.max(...side)-mid : (right-left)/2;
    const reach=clamp(advance-size*.067,size*.15,size*.24);
    const spread=Math.max(1,(hi-lo)*.28);
    return {
      head:snap(center,neck-size*.19),hip:snap(mid,level(.76)),
      hand:snap(mid+reach,palmY),backHand:snap(mid-reach,palmY),
      foot:snap(mid+spread,level(.95)),backFoot:snap(mid-spread,level(.95))
    };
  }

  function split(s,points) {
    const {pixels,size}=s, {head,hip,hand,backHand,foot,backFoot}=points;
    const neck=round(head[1]+(hip[1]-head[1])*.52);
    const heel=(foot[0]+backFoot[0])/2;
    // The gap between long boots can move to one side of the ankle
    // midpoint. Follow the transparent notch row by row down to the toes.
    function betweenFeet(y) {
      const pad=Math.abs(foot[0]-backFoot[0])*.34;
      for(let d=0;d<=pad;d++) for(const x of [round(heel)+d,round(heel)-d])
        if(s.rows[y][x]===".") return x;
      return heel;
    }
    const gaps=s.rows.map((_,y)=>betweenFeet(y));
    const g=Math.max(1,round(size*.075));
    const layers={head:[],torso:[],hand:[],backHand:[],foot:[],backFoot:[],cloth:[]};
    for(const pixel of pixels) {
      const [x,y]=pixel;
      const front=(x>=gaps[y])===(foot[0]>=backFoot[0]);
      const ankle=front?foot:backFoot;
      const glove=(x>=hip[0])===(hand[0]>=backHand[0])?hand:backHand;
      // Keep each painted boot and glove rigid. The gap between each
      // cutout and its parent is the section covered by the joint stroke.
      let name="torso";
      if(y<neck && (y<=neck-size*.12 || Math.abs(x-head[0])<=size*.30)) name="head";
      else if(y>=round(hip[1]+(ankle[1]-hip[1])*.58) &&
              (Math.abs(x-heel)<=Math.abs(ankle[0]-heel)+size*.075 || y>s.bottom-size*.07))
        name=front?"foot":"backFoot";
      else if(Math.abs(x-glove[0])<=g && Math.abs(y-glove[1])<=g && y>=neck &&
          (Math.abs(x-hip[0])>=size*.122 || x===glove[0]))
        name=glove===hand?"hand":"backHand";
      else if(x<hip[0]-size*.23) name="cloth";
      layers[name].push(pixel);
    }
    return layers;
  }

  const timing={
    idle:[260,130,120,210,110,100,140,170],
    walk:Array(12).fill(90),run:Array(12).fill(50),
    jump:[100,70,90,40,40,50,50,60,70,80,70,60,50,40,50,90,80,120],
    hurt:[100,40,70,50,60,100,90,80,120],
    float:[150,120,100,100,110,130,160,130,110,100,100,120],
    slash:[180,70,60,60,130,50,40,30,100,40,60,70,90,60,60,60,70,60,80,140],
    combo:[130,60,50,50,100,40,30,30,80,40,50,50,60,50,90,40,30,90,40,40,
      60,70,90,40,40,60,50,30,130,40,60,70,100,60,50,60,60,80,90,140]
  };
  const contacts={slash:[8],combo:[8,17,28]};
  // Authored at 40px tall. Root travel, head lead, grip displacement and
  // angle, front and rear foot displacement, counterbalance of the free hand.
  const neutral=[0,0,0,0,0,-48,0,0,0,0,0,0];
  const wind=[
    neutral,
    [0,1,0, -1,0,-55, 0,0,0,0, 0,0],
    [-1,2,-1, -5,-3,-82, 0,0,0,0, 4,-2],
    [-2,1,-2, -11,-7,-125, 0,0,0,0, 9,-3],
    [-3,2,-2, -18,-7,-161, -1,-2,0,0, 13,-4],
    [-2,0,-1, -16,-12,-144, 1,-4,0,0, 15,-5],
    [0,-2,1, -8,-17,-102, 5,-3,0,0, 10,-4],
    [3,0,2, 4,-12,-53, 7,0,0,0, 4,-2],
    [6,2,3, 10,-5,-4, 7,0,0,0, 1,-2],
    [7,3,4, 11,-2,10, 7,0,1,-1, 0,-2],
    [7,3,4, 10,-1,11, 7,0,3,-2, -1,-1],
    [7,3,3, 9,-1,8, 7,0,6,-1, -1,0],
    [7,2,2, 7,0,9, 7,0,7,0, 0,0]
  ];
  const attacks={
    slash:[...wind,
      [6,1,1, 5,-1,3, 7,0,6,-2, 1,0],
      [5,0,0, 3,-2,-10, 7,0,3,-3, 2,0],
      [4,0,-1, 2,-2,-24, 7,0,0,0, 3,-1],
      [2,1,-1, 1,-2,-37, 5,-3,0,0, 2,-1],
      [1,1,0, 0,-1,-43, 2,-2,0,0, 1,0],
      [0,0,0, 0,0,-50, 0,0,0,0, 0,0],neutral],
    combo:[...wind,
      [6,3,1, 4,0,13, 7,0,7,0, 3,0],
      [6,4,1, 2,-1,14, 7,0,7,0, 4,-2],
      [7,3,2, 6,-1,11, 9,-2,7,0, 2,-3],
      [10,1,3, 10,-4,-7, 13,-1,7,0, -1,-1],
      [13,-1,3, 9,-9,-39, 14,0,7,0, -2,0],
      [14,-2,2, 5,-14,-64, 14,0,9,-2, -2,0],
      [14,-2,0, 0,-17,-88, 14,0,12,-2, 1,1],
      [14,0,-1, -8,-14,-117, 14,0,14,0, 6,0],
      [13,2,-1, -15,-8,-147, 14,0,14,0, 10,-1],
      [13,4,-2, -18,-5,-170, 14,0,14,0, 14,-4],
      [14,-2,-1, -17,-8,-158, 15,-4,14,-1, 15,-6],
      [16,-9,0, -15,-10,-145, 15,-12,14,-8, 16,-6],
      [18,-14,0, -11,-12,-126, 16,-18,14,-15, 14,-5],
      [20,-12,1, -6,-15,-104, 21,-14,15,-15, 10,-3],
      [22,-6,2, 5,-12,-53, 25,-6,16,-10, 4,0],
      [24,3,4, 11,-4,9, 26,0,19,-2, 0,0],
      [25,5,5, 11,-3,16, 26,0,21,-2, -1,0],
      [25,5,4, 10,-3,16, 26,0,24,-1, -1,0],
      [25,4,3, 8,-3,13, 26,0,25,0, 0,0],
      [24,2,2, 7,-2,7, 26,0,25,0, 0,1],
      [23,3,1, 5,-1,4, 26,0,25,0, 2,0],
      [20,-1,-1, 4,-2,-5, 25,-2,19,-3, 4,0],
      [14,-6,-2, 3,-2,-15, 18,-6,12,-8, 5,-1],
      [7,-5,-1, 2,-1,-24, 10,-5,4,-6, 4,0],
      [1,1,0, 1,0,-36, 2,-2,0,0, 2,0],
      [0,2,1, 0,0,-42, 0,0,0,0, 1,0],neutral]
  };

  // Gaits use a linear stance phase and an elevated recovery. Foot travel
  // is opposite to the advancing arm, with a shorter contact in the sprint.
  function gait(i,running,p,scale) {
    const t=i/12, wave=Math.cos(t*2*Math.PI), lift=Math.cos(t*4*Math.PI);
    const reach=running?9:6, stance=running?1/3:.5;
    function step(u,key) {
      const phase=(u-stance)/(1-stance);
      const x=u<=stance ? 1-2*u/stance : -Math.cos(Math.PI*phase);
      const y=u<=stance ? 0 : -Math.sin(Math.PI*phase)*(running?8:4);
      const home=(p.hip[0]-p[key][0])/scale;
      return [home*.68+x*reach,y];
    }
    return [0,(running?2:1.5)*lift,running?3:1,
      -wave*(running?8:5)-2,-Math.abs(wave)*(running?5:2),-48+wave*16,
      ...step(t,"foot"),...step((t+.5)%1,"backFoot"),
      wave*(running?8:5)+2,-Math.abs(wave)*(running?5:2)];
  }

  const jumpY=[0,2,4,-1,-8,-14,-18,-21,-23,-23,-21,-18,-13,-7,0,4,2,0];
  function path(action,i,p,scale) {
    if(contacts[action]) return [...attacks[action][i]];
    if(action==="walk" || action==="run") return gait(i,action==="run",p,scale);
    if(action==="jump") {
      if(!i || i===17) return [...neutral];
      const y=jumpY[i], air=Math.max(-y,0)/23, tuck=Math.sin(air*1.57);
      const crouch=Math.max(0,y);
      return [0,y,tuck*2+crouch*.6, 3*tuck,-6*tuck,-45+air*29,
        4*tuck,Math.min(0,y)-4*tuck, -3*tuck,Math.min(0,y)-tuck, 3*tuck,-8*tuck];
    }
    if(action==="hurt") {
      const x=[0,-3,-7,-8,-7,-5,-3,-1,0][i], y=[0,-1,-4,-3,0,3,2,1,0][i];
      return [x,y,x*.5, x*.65,x*.6,-48-x*7,
        x*.6,Math.min(0,y)+x*.35,x,Math.min(0,y), -x*.9,x*.3];
    }
    if(action==="float") {
      const a=i*Math.PI/6;
      return [1.5*Math.sin(a),4*Math.cos(a)-4,0,0,0,-48,0,0,0,0,0,0];
    }
    const bob=[0,0,-1,-1.5,-1,0,1,1][i];
    return [0,bob,0,0,bob*.65,-48+bob*4,0,0,0,0,0,-bob*.4];
  }

  // Reuse source inks wherever possible. A fully populated 62-colour file
  // stays legal by matching the closest available colour for new materials.
  const symbols="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
  const luma=([r,g,b])=>r*3+g*6+b;
  function inks(s,source) {
    const palette={};
    const usage={};
    for(const [,,k] of s.pixels) {
      palette[k]=source[k];
      usage[k]=(usage[k]||0)+1;
    }
    const tone=k=>luma(rgb(palette[k]));
    const primary=Object.keys(palette).sort((a,b)=>usage[b]-usage[a]);
    const dark=primary.reduce((a,b)=>tone(a)<=tone(b)?a:b);
    function reserve(color) {
      const match=Object.keys(palette).find(k=>palette[k].toLowerCase()===color);
      if(match) return match;
      const k=[...symbols].find(ch=>!Object.hasOwn(palette,ch));
      if(k) { palette[k]=color; return k; }
      const target=rgb(color);
      const dist=k=>rgb(palette[k]).reduce((sum,n,i)=>sum+(n-target[i])**2,0);
      return primary.reduce((a,b)=>dist(a)<dist(b)?a:b);
    }
    function sample([x,y]) {
      let best=Infinity, color=primary[0];
      for(const [u,v,k] of s.pixels) {
        if(k===dark) continue;
        const d=(x-u)**2+(y-v)**2;
        if(d<best) {best=d;color=k;}
      }
      return color;
    }
    return {palette,dark,sample,reserve};
  }

  // Distances are measured in grip space. A shared outline pass keeps the
  // moving edge one native pixel wide at diagonal as well as axial angles.
  const lengths={none:0,sword:23,greatsword:30,dagger:13,hammer:21,spear:32};
  function weaponPixels(kind,angle,scale,ink) {
    const shape=[];
    if(kind==="none") return {shape,reach:0};
    const u=Math.cos(rad(angle)),v=Math.sin(rad(angle));
    const reach=round(lengths[kind]*scale);
    const metal=ink.reserve("#a7b9d7"),shadow=ink.reserve("#50628c");
    const edge=ink.reserve("#f9ffef"),gold=ink.reserve("#ffbf60"),bronze=ink.reserve("#b87141");
    const blue=ink.reserve("#65e2ef");
    const long=kind==="spear", hammer=kind==="hammer";
    const radius=reach+round(3*scale)+2, guard=(kind==="greatsword"?5:3)*scale;
    const hilt=(long?10:5)*scale;
    for(let y=-radius;y<=radius;y++) for(let x=-radius;x<=radius;x++) {
      const p=x*u+y*v,q=y*u-x*v,a=Math.abs(q);
      let k;
      if(p< -hilt || p>reach+.42) continue;
      if((long || hammer) && p>reach-8*scale) {
        if(hammer) {
          const d=Math.abs(p-reach+4*scale);
          if(a>7*scale || d+a>9.7*scale) continue;
          k=a>5.7*scale?edge:a>4.2*scale?metal:d<1.3*scale?gold:a<1.7*scale?bronze:shadow;
        } else {
          if(a>Math.min((reach-p)*.56+.65, .72*(p-reach+8*scale)+.64, 3*scale)) continue;
          k=q<-.58*scale?edge:q<.6*scale?blue:shadow;
        }
      } else if(!long && !hammer && Math.abs(p-guard+.25*a)<Math.max(.66,1.15*scale) &&
                a<(kind==="greatsword"?6:4)*scale) {
        k=a<1.2*scale?blue:p<guard?gold:bronze;
      } else if(long || hammer || p<guard) {
        if(a>Math.max(.66,1.12*scale)) continue;
        k=p< -hilt+1.6*scale?gold:q<0?bronze:shadow;
      } else {
        const breadth=(kind==="greatsword"?3.35:kind==="dagger"?1.3:1.85)*scale;
        if(a>Math.min(Math.max(.66,breadth),(reach-p)*.45+.73)) continue;
        k=q<-.4*scale || p>reach-scale?edge:q<.8*scale?metal:shadow;
        if(kind==="greatsword" && a<.64*scale && p<reach*.72) k=blue;
      }
      shape.push([x,y,k,p]);
    }
    return {shape,reach};
  }

  function plan(s,p,options,ink) {
    const {action,speed,weapon,amount}=options;
    const scale=clamp(s.size/40,.18,2.4), power=scale*amount;
    const bladeScale=clamp(scale,.32,1.55);
    const hits=contacts[action]||[];
    const heavy=weapon==="greatsword" || weapon==="hammer";
    const thrust=weapon==="spear" || weapon==="dagger";
    const fixed=action==="float" || s.size<7 || s.right-s.left<3;
    // Scale the stride separately from the reach so the upper arm cannot
    // stretch through a full body length on an exaggerated wind-up.
    const reach=hits.length?scale*Math.min(1.05,amount):power;
    const stride=hits.length?scale*Math.min(.96,amount*.78):power;
    const rise=fixed || action==="idle" ? Math.max(.4,power) : power;
    let priorHead=0;
    return timing[action].map((duration,i)=>{
      const frame=path(action,i,p,scale);
      let [x,y,lead,gx,gy,angle,fx,fy,bx,by,ox,oy]=frame;
      const hit=hits.includes(i);
      if(hits.length) {
        if(heavy) {
          duration*=hit?1.5:[4,14,22,25,32].includes(i)?1.65:1.12;
          if([4,14,22].includes(i)) {y+=1;lead-=1;angle-=7;}
          if(hit) {lead+=1;gx-=1;gy-=2;angle+=3;}
        }
        if(thrust && i>=2 && i<=12) {
          const k=i-2;
          gx=[-2,-4,-7,-7,-5,3,12,11,8,5,4][k];
          gy=[-2,-2,-2,-3,-4,-5,-6,-5,-4,-3,-2][k];
          angle=[-37,-21,-10,-6,-3,-2,0,1,3,6,10][k];
          if(weapon==="spear") {
            ox+=Math.max(0,12-2*Math.abs(i-8));
            oy-=3;
          }
        }
        if(weapon==="none") {
          // Brace the fist close to the chest, then jab straight out.
          // The return cut becomes an uppercut and the leap a hammer fist.
          if(i>=2 && i<=12) {
            gx=[-2,-4,-6,-5,-3,5,13,12,9,6,3][i-2];
            gy=[-2,-3,-4,-6,-7,-8,-8,-7,-6,-4,-3][i-2];
          } else if(i>=13 && i<=32 && action==="combo") {
            gx=[1,0,4,9,10,8,6,3,1,-2,-3,-4,-3,1,7,12,11,10,8,6][i-13];
            gy=[-2,-1,-2,-6,-12,-14,-13,-9,-5,-4,-4,-5,-7,-10,-10,-5,-3,-3,-2,-2][i-13];
          }
          ox*=.42;
          duration*=.86;
        }
        if(weapon==="dagger") duration*=hit ? .85 : .75;
      }
      if(weapon!=="none" && !fixed) gy-=2;
      const grip=weaponPixels(weapon,angle,bladeScale,ink);
      const root=[round(x*stride),round(y*rise)];
      const hip=add(p.hip,...root);
      const head=add(p.head,x*stride+lead*power, (y*.74+priorHead*.26)*rise);
      const cloth=add(root,-lead*.38*power,(priorHead-y)*power*.45);
      priorHead=y;
      let hand=add(p.hand,root[0]+gx*reach,root[1]+gy*reach);
      let backHand=add(p.backHand,root[0]+ox*reach,root[1]+oy*reach);
      const foot=add(p.foot,fx*stride,fy*power),backFoot=add(p.backFoot,bx*stride,by*power);
      if(fixed) {
        hand=add(p.hand,...root);
        backHand=add(p.backHand,...root);
      }
      // The heel is the world floor. Raise the grip using the rotated
      // weapon's real footprint, including the edge of a hammer head.
      if(grip.shape.length && !fixed) {
        const bottom=Math.max(...grip.shape.map(row=>row[1]))+1;
        hand[1]=Math.min(hand[1],s.bottom-bottom);
      }
      const ms=clamp(round(duration/speed/10)*10,20,5000);
      return {fixed,root,hip,head,cloth,hand,backHand,foot,backFoot,angle,grip,hit,ms};
    });
  }

  function segment(a,b,visit) {
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const steps=Math.max(Math.abs(dx),Math.abs(dy),1);
    for(let i=0;i<=steps;i++) visit(round(a[0]+dx*i/steps),round(a[1]+dy*i/steps));
  }
  function limb(put,start,end,radius,side,ink,k,ground) {
    const [dx,dy]=[end[0]-start[0],end[1]-start[1]];
    // Shorten projected upper/lower links through the bend, keeping hand
    // and ankle targets locked. The elbow and knee bend in opposite directions.
    const d=Math.hypot(dx,dy);
    if(d<2) return;
    const bend=side*Math.min(.36,(radius+1.5)/d);
    const joint=add(start,dx*.49-dy*bend,dy*.49+dx*bend);
    const stroke=(w,color)=>{
      const dot=(x,y)=>{
        for(let a=-w;a<=w;a++) for(let b=-w;b<=w;b++)
          if(a*a+b*b<=w*w+.1 && y+b<=ground) put(x+a,y+b,color);
      };
      segment(start,joint,dot);
      segment(joint,end,dot);
    };
    stroke(radius+1,ink.dark);
    stroke(radius,k);
  }

  function figure(s,layers,p,ink) {
    const {size,pixels}=s;
    const r=clamp(round(size*.035),0,4);
    const anchors={}, fills={};
    for(const name of ["backHand","hand","backFoot","foot"]) {
      const arm=name==="hand" || name==="backHand";
      const sign=name==="backHand" || name==="backFoot"?-1:1;
      const attach=add(p.hip,sign*(arm ? .112 : .068)*size,arm?-size*.14:0);
      anchors[name]=attach;
      fills[name]=ink.sample(arm?attach:p[name]);
    }
    // Keep the trailing edge of the hair, cape or scarf attached through
    // head turns. Only bridge original neighbouring pixels at the seam.
    const seams=[];
    const solid=new Map();
    for(const name of ["head","torso"]) for(const [x,y,k] of layers[name])
      solid.set(y*128+x,[name,k]);
    for(const [x,y,k] of layers.cloth) {
      const join=x<127 && solid.get(y*128+x+1);
      if(join) seams.push([x,y,k,...join]);
    }
    const coat=ink.sample(add(p.hip,0,-size*.075));
    return (put,pose)=>{
      const {root,hip,head,hand,backHand,foot,backFoot,fixed,grip}=pose;
      const stamp=(pixels,[dx,dy])=>{
        for(const [x,y,k] of pixels) put(x+dx,y+dy,k);
      };
      const offset=(a,b)=>[a[0]-b[0],a[1]-b[1]];
      function drawWeapon() {
        for(const [x,y] of grip.shape) {
          const a=hand[0]+x,b=hand[1]+y;
          put(a-1,b,ink.dark);put(a+1,b,ink.dark);put(a,b-1,ink.dark);put(a,b+1,ink.dark);
        }
        for(const [x,y,k] of grip.shape) put(hand[0]+x,hand[1]+y,k);
      }
      if(fixed) {
        stamp(pixels,root);
        drawWeapon();
        return;
      }
      function joint(name,at) {
        if(!layers[name].length) return;
        const arm=name==="hand" || name==="backHand";
        const start=add(anchors[name],...root);
        const [dx,dy]=offset(at,p[name]);
        if(dx!==root[0] || dy!==root[1])
          limb(put,start,at,r,arm?1:-1,ink,fills[name],s.bottom);
        if(name!=="hand") stamp(layers[name],[dx,dy]);
      }
      const face=offset(head,p.head);
      for(const [x,y,k,name,shade] of seams) {
        const [dx,dy]=name==="head"?face:root;
        const a=add([x,y],...pose.cloth), b=[x+dx+1,y+dy];
        segment(a,b,(u,v)=>put(u,v,k===ink.dark?k:shade===ink.dark?k:shade));
      }
      stamp(layers.cloth,pose.cloth);
      // Replace a vacated sleeve's inner edge underneath the new arm.
      for(const name of ["hand","backHand"]) {
        const [dx,dy]=offset(pose[name],p[name]);
        if(dx===root[0] && dy===root[1]) continue;
        for(const [x,y] of layers[name]) {
          const distance=Math.abs(x-p.hip[0]);
          if(distance<=size*.18) put(x+root[0],y+root[1],distance>size*.15?ink.dark:coat);
        }
      }
      joint("backFoot",backFoot);
      joint("foot",foot);
      joint("backHand",backHand);
      if(face[0]!==root[0] || face[1]!==root[1]) {
        const neck=add(hip,0,-size*.145);
        limb(put,neck,head,r+1,1,ink,fills.hand,s.bottom);
      }
      stamp(layers.torso,root);
      const wind=hand[0]<hip[0] || hand[1]<head[1] ||
        (hand[1]<head[1]+size*.12 && hand[0]<head[0]+size*.15);
      if(!wind) stamp(layers.head,face);
      joint("hand",hand);
      drawWeapon();
      stamp(layers.hand,offset(hand,p.hand));
      if(wind) stamp(layers.head,face);
    };
  }

  function striking(pose) {
    const {grip,hand}=pose;
    const edge=grip.shape.filter(([, , ,p])=>p>=grip.reach*.5);
    const xs=edge.map(([x])=>hand[0]+x), ys=edge.map(([,y])=>hand[1]+y);
    if(!edge.length) {xs.push(hand[0]);ys.push(hand[1]);}
    const [x,u]=extent(xs),[y,v]=extent(ys);
    return {x:x-1,y:y-1,w:u-x+3,h:v-y+3};
  }
  function effects(put,poses,i,action,ink,s) {
    const pose=poses[i],hits=contacts[action]||[];
    const white=ink.reserve("#fffee9"),light=ink.reserve("#97fbee"),mid=ink.reserve("#42bccc");
    const star=(x,y,n)=>{
      for(let d=-n;d<=n;d++) {put(x+d,y,light);put(x,y+d,light);}
      put(x,y,white);
    };
    if(action==="float") {
      if(i>=1 && i<=5) star(s.right+2,s.top+2-round(i*.66),Math.min(i-1,5-i));
      if(i>=7 && i<=11) star(s.left-2,s.bottom-2-round((i-6)*.66),Math.min(i-7,11-i));
    }
    const blade=pose.grip.reach;
    const unit=clamp(s.size/40,.42,1.4);
    if(action==="idle" && blade && i>=2 && i<=4) {
      const a=rad(pose.angle);
      star(pose.hand[0]+round(blade*Math.cos(a)),pose.hand[1]+round(blade*Math.sin(a)),i===3?3:1);
    }
    if(action==="hurt" && i>0 && i<=3) {
      const x=s.right+pose.root[0]+round(i*unit),y=pose.hip[1]-round(s.size*.16);
      star(x,y,Math.max(0,round((4-i)*unit)));
      put(x+round(3*unit),y-round(3*i*unit),light);
      put(x+round(2*i*unit),y+round(2*i*unit),white);
    }
    // Short, low trails emerge only on heel release or landing.
    if((action==="walk" || action==="run" || action==="jump") && !pose.fixed) {
      const jump=action==="jump",run=action==="run";
      const age=jump?(i>=14?i-14:i-3):(i+(run?2:0))%6;
      if(age>=0 && age<=2) {
        const base=poses[(i-age+poses.length)%poses.length];
        const left=Math.min(base.foot[0],base.backFoot[0]);
        const right=Math.max(base.foot[0],base.backFoot[0]);
        const dust=ink.reserve("#d8b396");
        for(const sign of jump?[-1,1]:[-1]) {
          const x=(sign<0?left:right)+round(sign*(6+age*(run?4:2))*unit);
          const y=s.bottom-round((age+1)*unit);
          put(x,y,dust);
          if(!age || (run && age===1)) {
            put(x+sign,y,white);
            put(x+sign*round(unit*3),y-1,dust);
          }
        }
      }
    }
    if(i>0 && hits.some(j=>i>=j-2 && i<=j+1) && blade) {
      const prev=poses[i-1];
      const sweep=pose.angle-prev.angle;
      const span=Math.max(1,round(blade*.18));
      const n=Math.ceil(blade*Math.abs(rad(sweep))*2)+16;
      // Sweep the tip through a changing grip position. Sparse glints along
      // the inside edge preserve the direction of a fast cut or thrust.
      for(let j=0;j<=n;j++) {
        const t=j/n, a=rad(prev.angle+sweep*t);
        const x=prev.hand[0]+(pose.hand[0]-prev.hand[0])*t;
        const y=prev.hand[1]+(pose.hand[1]-prev.hand[1])*t;
        for(let q=0;q<=t*span;q++) {
          put(round(x+(blade-q)*Math.cos(a)),round(y+(blade-q)*Math.sin(a)),
            q===0?white:q<=2?light:mid);
        }
        if(blade>=15 && Math.abs(sweep)>25 && t>.32 && t<.9)
          put(round(x+(blade-span-2)*Math.cos(a)),round(y+(blade-span-2)*Math.sin(a)),light);
      }
    }
    for(const hit of hits) {
      const age=i-hit;
      if(age<0||age>3) continue;
      const contact=poses[hit],a=rad(contact.angle),reach=contact.grip.reach;
      const x=contact.hand[0]+round(Math.cos(a)*(reach||4*unit));
      const y=contact.hand[1]+round(Math.sin(a)*(reach||4*unit));
      if(!reach && !age && i) {
        const prev=poses[i-1].hand;
        for(const sign of [-1,1]) {
          const dy=round(4*unit)*sign;
          segment(add(prev,-3*unit,dy),add(contact.hand,-2*unit,dy),(u,v)=>put(u,v,light));
        }
      }
      if(!age) star(x,y,clamp(round(s.size*.075),1,4));
      else for(const [dx,dy] of [[2,-3],[4,-1],[3,1],[-1,-2]]) {
        const d=Math.sqrt(age)*clamp(s.size/50,.35,1.7);
        put(round(x+dx*d),round(y+dy*d+d*d*.3),age===1?white:age===2?light:mid);
      }
    }
  }

  // Measure the entire clip before deciding its shared frame size. Keep
  // original canvas margins where possible, then grow only the missing axes.
  function axis(low,high,original) {
    const span=high-low+1;
    if(span>128) throw Error("동작 범위가 128px를 넘어요. 그림을 줄이거나 움직임의 크기를 낮춰 주세요.");
    const size=Math.max(original,Math.min(128,span+2));
    const rim=size-span>=2?1:0;
    return {size,offset:clamp(0,rim-low,size-rim-1-high)};
  }

  function render(doc,points,settings={}) {
    const s=inspect(doc), p=points||anchors(s);
    for(const name of parts) {
      const pair=p[name];
      if(!Array.isArray(pair) || pair.length!==2 ||
         pair.some((v,i)=>!Number.isInteger(v) || v<0 || v>=(i?s.height:s.width)))
        throw Error("관절을 원본 그림 안으로 옮겨 주세요.");
    }
    const options={action:"idle",speed:1,amount:1,direction:"right",weapon:"none",effects:false,...settings};
    const {action,speed,amount,direction,weapon}=options;
    if(typeof action!=="string" || typeof weapon!=="string" ||
       !Object.hasOwn(timing,action) || !Object.hasOwn(lengths,weapon) ||
       !["left","right"].includes(direction) ||
       !Number.isFinite(speed) || !Number.isFinite(amount) ||
       speed<.5 || speed>2 || amount<.5 || amount>1.5)
      throw Error("동작, 무기, 방향과 속도 설정을 확인하세요.");
    const ink=inks(s,doc.palette), layers=split(s,p);
    const poses=plan(s,p,options,ink);
    const draw=figure(s,layers,p,ink);
    let left=p.hip[0],right=left,top=s.bottom,bottom=s.bottom;
    const cells=poses.map((pose,i)=>{
      const pixels=new Map();
      function put(x,y,k) {
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        pixels.set((y+512)*1024+x+512,k);
      }
      const effect=(x,y,k)=>{if(y<=s.bottom || action==="float") put(x,y,k);};
      if(options.effects) effects(effect,poses,i,action,ink,s);
      draw(put,pose);
      // Retain the attachment point even for art without a visible hand.
      left=Math.min(left,pose.hand[0]);right=Math.max(right,pose.hand[0]);
      top=Math.min(top,pose.hand[1]);bottom=Math.max(bottom,pose.hand[1]);
      return pixels;
    });
    const {size:w,offset:ox}=axis(left,right,s.width);
    const {size:h,offset:oy}=axis(top,bottom,s.height);
    const flip=direction==="left", mirror=x=>flip?w-1-x:x;
    const hits=[],sockets=[],palette={};
    const frames=cells.map((pixels,index)=>{
      const rows=Array.from({length:h},()=>Array(w).fill("."));
      for(const [id,k] of pixels) {
        const x=(id%1024)-512+ox, y=Math.floor(id/1024)-512+oy;
        rows[y][mirror(x)]=k;
        palette[k]=ink.palette[k];
      }
      const pose=poses[index], [gx,gy]=pose.hand;
      sockets.push([mirror(gx+ox),gy+oy,flip?180-pose.angle:pose.angle]);
      if(pose.hit) {
        const b=striking(pose);
        const x=Math.max(0,b.x+ox), y=Math.max(0,b.y+oy);
        const width=Math.min(w,b.x+b.w+ox)-x, height=Math.min(h,b.y+b.h+oy)-y;
        hits.push({index,x:flip?w-x-width:x,y,w:width,h:height});
      }
      return {ms:pose.ms,rows:rows.map(row=>row.join(""))};
    });
    const slug=String(doc.name||"").toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^[-_]+/,"")||"sprite";
    const out={name:slug.slice(0,47-action.length)+"-"+action,palette,frames};
    const px=ox+p.hip[0];
    metadata.set(out,{pivot:[flip?w-px:px,oy+s.bottom+1],hits,sockets});
    return out;
  }
  return {detect:doc=>anchors(inspect(doc)),render,meta:doc=>metadata.get(doc)||null};
})();
