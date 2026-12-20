// Part-space motion tracks are independent of the artwork. One joint solver
// drives the preview, editable pixel export, collision data and batch renderer.
const motionEngine = (() => {
  const width=96, height=64, floor=58;
  const {actors}=characterRigs;
  const skins = {
    knight:["황혼 기사","plate","long","sword","steel","ember","tide"],
    skeleton:["해골 전사","bone","short","axe","ash","plum","jade"],
    ranger:["숲의 파수꾼","scout","long","spear","forest","gold","jade"],
    oni:["산도깨비","plate","none","hammer","iron","red","sun"],
    rogue:["밤의 도적","scout","short","dagger","violet","ice","lilac"]
  };
  const weapon = {sword:"장검",axe:"전투 도끼",hammer:"전쟁 망치",spear:"창",dagger:"단검"};
  const lengths = {sword:17,axe:16,hammer:16,spear:20,dagger:12};
  const armors = {plate:"판금",scout:"경갑",bone:"뼈 갑옷"};
  const capes = {long:"긴 망토",short:"짧은 망토",none:"없음"};
  const motions = {idle:"대기",walk:"걷기",run:"달리기",jump:"점프",slash:"단일 공격",combo:"3단 콤보",hurt:"피격",special:"전용기"};
  const metals = {
    steel:["은빛","3c3858 665e80 9196bb c6d5ea eff6ff"],
    ash:["잿빛","473a42 716068 998582 c9bba1 ffe8c2"],
    forest:["청동","1b343b 2b5956 558675 90b08e e0e5ae"],
    iron:["흑철","26233d 433d52 655e76 9193a3 d3cacc"],
    violet:["자수정","352953 514577 8366a1 af91c3 e7d6ed"],
    brass:["황동","5b3742 97514a c7804b e8b863 ffe9a3"],
    frost:["빙하","20365b 2e5b82 5087ab 84c9d2 def1e3"],
    ruby:["진홍","54243c 87384b b85454 e48264 ffc693"]
  };
  const dyes = {
    ember:["주홍","85243b ce432d f77d20 ffbf36 fff2a0"],plum:["자주","421e46 782c52 ac3e65 e56a75 f1ac87"],
    gold:["금빛","773843 a76634 f1ab43 ffdb76 fff3c0"],red:["핏빛","581530 8e243b c7353a e84f3c ff9558"],
    ice:["비취","163751 185b72 279999 76dac3 b6f9d8"], navy:["군청","231d3b 313063 3d4c8d 647dcc 98c4f5"],
    moss:["이끼","263336 3b5741 6a8753 acc15f f0dc86"],linen:["아마","5b4651 9b7c75 c2a595 e6d6af fff1d8"]
  };
  const trails = {
    tide:["파도","336397 3895bf 5bd5de a9f6ed e3fff3"], jade:["비취","367b71 4eab75 7ddc83 c0ef98 f7ffc6"],
    sun:["불씨","b2432d ef6c24 f8a436 ffdb72 fff4c6"],lilac:["라일락","63559c 9365c4 c782df e6b7f5 fff1f1"],
    pearl:["진주","556880 888bac bfc6d9 e3edef fffff5"],ruby:["선홍","9b2646 e24249 fa7458 ffad7b fff4c6"]
  };
  const impacts = {combo:[10,18,36],slash:[10]};
  const fields = {skin:skins,motion:motions,weapon,armor:armors,cape:capes,metal:metals,dye:dyes,trail:trails,
    effects:{none:"끄기",fine:"얇게",bold:"강하게"},direction:{right:"오른쪽",left:"왼쪽"}};
  const baseInk = {
    k:"#20182f",n:"#141626",w:"#fffdef",t:"#147692",f:"#ffe680",
    N:"#734344",H:"#cf8053",J:"#febc80",K:"#ffdf9e",B:"#97868d",S:"#ddcbb3",W:"#fff2d2",
    A:"#404061",U:"#7684b0",E:"#bfceee",T:"#edf5ff",O:"#ff862b",D:"#ac969a",R:"#736681"
  };
  function preset(skin="knight") {
    const [,armor,cape,weapon,metal,dye,trail]=skins[skin];
    return {skin,armor,cape,weapon,metal,dye,trail,model:"character",motion:"combo",effects:"fine",direction:"right",speed:1,edits:{}};
  }
  function colors(c) {
    const result={...baseInk};
    function ramp(keys,tones) {
      tones[1].split(" ").forEach((tone,i)=>result[keys[i]]="#"+tone);
    }
    ramp("vabcd",metals[c.metal]);
    ramp("mroye",dyes[c.dye]);
    for(const keys of ["iuglj","PVQML","CYFZI"]) ramp(keys,trails[c.trail]);
    return result;
  }
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  function frameKey(c,i) {
    return (c.model==="classic"?"":c.skin+"/")+c.motion+"/"+i;
  }
  function label(c) {
    return c.motion==="special"?actors[c.skin].title:motions[c.motion];
  }
  function actions(c) {
    return Object.keys(motions).filter(key=>c.model!=="classic" || key!=="special");
  }
  function timing(c) {
    return c.model==="classic"?motionTracks[c.motion]:actors[c.skin].tracks[c.motion].ms;
  }
  function contacts(c) {
    return c.motion==="special"?actors[c.skin].hits:impacts[c.motion]||[];
  }
  function upgrade(c) {
    if(c.model!=="classic") return c;
    const edits=Object.fromEntries(Object.entries(c.edits).map(([id,e])=>[c.skin+"/"+id,e]));
    return {...c,model:"character",edits};
  }
  // Imported motion settings are data only. Always derive the joints and
  // default hitboxes afresh instead of trusting imported cached coordinates.
  function parse(source) {
    const c=source?.config;
    const bad=()=>{throw Error("모션 설정 파일의 버전과 부품, 좌표를 확인하세요.");};
    if(![1,2].includes(source?.version) || !c || typeof c!=="object") bad();
    const clean=preset();
    clean.model=source.version===1?"classic":"character";
    if(c.model!==undefined && c.model!==clean.model) bad();
    if(source.version===2 && !c.model) bad();
    for(const [key,choices] of Object.entries(fields)) {
      if(typeof c[key]!=="string" || !Object.hasOwn(choices,c[key])) bad();
      clean[key]=c[key];
    }
    if(!actions(clean).includes(clean.motion)) bad();
    if(c.edits!==undefined && (!c.edits || typeof c.edits!=="object" || Array.isArray(c.edits))) bad();
    if(!Number.isFinite(c.speed) || c.speed<.5 || c.speed>2) bad();
    clean.speed=c.speed;
    for (const [id,e] of Object.entries(c.edits || {})) {
      const tokens=id.split("/");
      const skin=clean.model==="classic"?c.skin:tokens.shift();
      const [motion,frame]=tokens;
      if(tokens.length!==2 || !Object.hasOwn(skins,skin) || !actions(clean).includes(motion)
        || !/^(0|[1-9]\d{0,2})$/.test(frame) || +frame>=timing({...clean,skin,motion}).length) bad();
      if(!e || typeof e!=="object" || Array.isArray(e)) bad();
      const out={};
      for(const [k,v] of Object.entries(e)) {
        if(k==="box") {
          if(!Array.isArray(v) || v.length!==4 || !int(v[0],0,95) || !int(v[1],0,63)
            || !int(v[2],1,width-v[0]) || !int(v[3],1,height-v[1])) bad();
        } else if(k==="off") {if(typeof v!=="boolean") bad();}
        else if(k==="ms") {if(!int(v,20,5000)||v%10) bad();}
        else if(k==="angle") {if(!int(v,-180,180)) bad();}
        else if(!int(v,-5,5) || !(["hx","hy","dx","dy"].includes(k)
          || (clean.model==="character" && ["px","py","fx","fy","rx","ry","tx","ty"].includes(k)))) bad();
        out[k]=v;
      }
      clean.edits[id]=out;
    }
    return clean;
  }
  // Keep the v1 choreography intact for saved projects. It is never used to
  // generate the character rigs or their attacks.
  function classicPose(c,i) {
    const p=structuredClone(motionTracks[c.motion][i]);
    const attack=!!impacts[c.motion], combo=c.motion==="combo";
    const heavy=c.weapon==="hammer"||c.weapon==="axe";
    const agile=c.weapon==="dagger";
    p.phase=attack?(combo&&i>=27?3:combo&&i>=15&&i<=22?2:i>=7&&i<=14?1:0):0;
    const hit=impacts[c.motion]?.includes(i);
    // The pelvis leads the windup. Heavy weapons need more time to reverse.
    if(attack) {
      const hold=i===6 || (combo && [15,23,29,30].includes(i));
      const accel=[8,9,17,34,35].includes(i);
      if(heavy) {
        p.ms*=hold ? 1.5 : hit ? 1.45 : accel ? .92 : 1.09;
        if(hold) {p.head[1]++;p.hip[1]++;p.angle-=6;}
        if([11,12,37,38].includes(i)) {p.head[1]++;p.head[0]++;p.angle+=3;}
        if(c.weapon==="hammer") p.ms*=1.08;
      }
      if(agile) {
        p.ms*=hit ? .9 : .74;
        p.hand[0]+=p.hand[0]>18?2:0;
        if(hit) p.head[0]++;
      }
      if(c.weapon==="spear" && i>=7 && i<=12) {
        // A short point-first thrust precedes the rising cut.
        const q=i-7;
        p.angle=[-111,-57,-23,-4,0,4][q];
        p.hand=[[11,11],[16,13],[21,14],[27,14],[26,15],[24,16]][q];
        p.arm[2]=p.hand[0]-5;p.arm[3]=p.hand[1]+2;
      }
    }
    if(c.skin==="skeleton") {p.head[0]++;p.arm[3]++;p.far[1]++;}
    if(c.skin==="oni") {p.head[1]--;p.hip[1]--;p.arm[0]--;p.far[0]++;p.ms*=1.08;}
    if(c.skin==="rogue") {p.head[0]++;p.head[1]++;p.hip[1]++;p.far[0]-=2;p.ms*=.95;}
    if(c.skin==="ranger") {p.head[1]--;p.far[1]--;p.arm[1]--;}
    // Keep contacts on the shared beats, but change the path between them.
    // A low passing step for the rogue, a planted smash for the oni, and
    // a hanging leap for the ranger. Offset the elbow along with the grip.
    function grip(x,y,angle) {
      p.arm[2]+=Math.round((x-p.hand[0])*.6);
      p.arm[3]+=Math.round((y-p.hand[1])*.6);
      p.hand=[x,y];p.angle=angle;
    }
    if(attack) {
      if(agile && i>=3 && i<=13) {
        const q=i-3;
        grip([16,15,14,14,16,18,23,27,27,24,21][q],
          [15,15,16,16,16,15,15,14,14,15,16][q],
          [-62,-81,-98,-101,-85,-55,-23,-6,0,5,11][q]);
      }
      if(c.weapon==="hammer" && i>=4 && i<=13) {
        const q=i-4;
        grip([12,11,10,10,14,20,24,24,23,21][q],
          [10,9,8,7,6,8,14,16,16,16][q],
          [-110,-126,-131,-124,-98,-56,6,18,14,12][q]);
      }
      if(c.skin==="rogue") {
        if((i>=5 && i<=13) || (combo && i>=30 && i<=41)) {
          p.head[0]+=2;p.head[1]++;p.arm[0]+=2;p.rear[0]-=2;
          p.far[0]-=3;p.far[1]-=2;
        }
        if(combo && i>=25 && i<=35) {
          const q=i-25;
          p.y=[0,-1,-1,-2,-2,-3,-3,-2,-1,-1,0][q];
          p.x=[6,7,7,7,8,8,9,11,14,17,18][q];
          p.rear=[8,19,4,20];p.front=[17,18,19,20];p.ms*=.72;
          if(agile) grip([9,9,10,10,11,12,14,16,19,23,26][q],
            [17,17,18,18,18,18,17,16,15,14,14][q],
            [-186,-191,-193,-195,-202,-208,-231,-260,-301,-333,-359][q]);
        }
        if(combo && agile && i>=36) p.angle-=360;
      }
      if(c.skin==="oni") {
        p.front[2]++;p.rear[2]--;p.rear[0]--;
        if(combo && i>=25 && i<=35) {
          p.y=Math.round(p.y*.6);p.x+=Math.min(2,35-i);
          p.head[0]--;p.far[1]-=4;
          if(heavy) grip(p.hand[0],p.hand[1]-1,p.angle+(i<=31?19:2));
        }
        if(combo && i>=36 && i<=41) {
          p.hip[1]+=2;p.head[1]+=2;p.front[0]+=2;p.arm[1]++;
          p.ms*=i===36?1.3:.93;
        }
      }
      if(c.skin==="skeleton") {
        // Let the skull trail the ribs on the snap and bob past on the stop.
        if([8,9,17,18,34,35].includes(i)) {p.head[0]-=2;p.head[1]--;p.ms*=.8;}
        if([11,12,19,37,38].includes(i)) {p.head[0]++;p.head[1]++;p.far[0]-=2;}
        if(combo && i>=26 && i<=34) {
          p.rear=[8,18,5,17];p.front=[18,18,16,21];p.far=[21,12];
        }
      }
      if(c.skin==="ranger" && combo && i>=26 && i<=35) {
        p.y+=Math.round(p.y*.25);
        p.front=[18,16,21,18];p.rear=[9,20,6,19];
        if(i>=28 && i<=31) p.ms*=1.18;
      }
    }
    if(heavy&&!attack) {p.angle+=9;p.hand[0]--;p.hand[1]++;}
    return p;
  }
  function solve(c,i) {
    const e=c.edits[frameKey(c,i)]||{};
    const p=c.model==="classic" ? classicPose(c,i) :
      characterRigs.pose(c,i,e,contacts(c),skins[c.skin][3]);
    if(!p.bones) {
      p.head[0]+=e.hx||0;
      p.head[1]+=e.hy||0;
      p.arm[2]+=Math.round((e.dx||0)*.6);
      p.arm[3]+=Math.round((e.dy||0)*.6);
    }
    p.hand[0]+=e.dx||0;p.hand[1]+=e.dy||0;
    p.angle+=e.angle||0;
    p.baseMs=Math.round(p.ms/10)*10;
    p.ms=clamp(Math.round((e.ms||p.ms)/c.speed/10)*10,20,5000);
    p.ox=20+p.x; p.oy=35+p.y;
    // Fit the actual blade outline to the stage. Keep the grip and elbow joined.
    let bottom=0, top=64;
    p.tool=[];
    rigWeapons.draw(p,c,(x,y,key)=>{
      p.tool.push([x,y,key]);
      bottom=Math.max(bottom,y+p.oy);
      top=Math.min(top,y+p.oy);
    });
    const correction=Math.max(1-top,0)-Math.max(0,bottom-floor+1);
    if(correction) {
      p.hand[1]+=correction;
      if(!p.bones) p.arm[3]+=Math.round(correction*.6);
      for(const v of p.tool) v[1]+=correction;
    }
    if(p.bones) {
      characterRigs.finishArm(p);
      p.frame=i;
    }
    p.grip=[p.ox+p.hand[0],p.oy+p.hand[1]];
    return p;
  }
  function box(p,c) {
    const u=Math.cos(p.angle*Math.PI/180), v=Math.sin(p.angle*Math.PI/180);
    const surface=p.tool.filter(([x,y])=>(x-p.hand[0])*u+(y-p.hand[1])*v>= (c.weapon==="spear"?11:6));
    const xs=surface.map(pt=>pt[0]+p.ox), ys=surface.map(pt=>pt[1]+p.oy);
    const x=Math.max(0,Math.min(...xs)-1),y=Math.max(0,Math.min(...ys)-1);
    return [x,y,Math.min(width,Math.max(...xs)+2)-x,Math.min(height,Math.max(...ys)+2)-y];
  }
  // A short tapered ribbon spans the actual previous and current weapon tips.
  // It is behind the body and never affects the collision geometry.
  function trail(path,i,c,put) {
    const end=path[i], start=path[i-1];
    if(!start || !end.phase || c.effects==="none") return;
    const a=end.angle-start.angle;
    const big=c.effects==="bold";
    const thrust=c.weapon==="spear" && (c.model==="classic" ? i>=9 && i<=10 :
      contacts(c).some(n=>i===n || i===n-1));
    if(Math.abs(a)<19 && !thrust) return;
    const r=lengths[c.weapon], steps=Math.max(10,Math.ceil(Math.abs(a)*.65));
    for(let j=0;j<=steps;j++) {
      const t=j/steps, theta=(start.angle+a*t)*Math.PI/180;
      const x=start.grip[0]+t*(end.grip[0]-start.grip[0]);
      const y=start.grip[1]+t*(end.grip[1]-start.grip[1]);
      const u=Math.cos(theta),v=Math.sin(theta);
      const span=(big?5:2.25)*Math.sin(t*1.7);
      for(let q=0;q<span;q+=.5) {
        put(Math.round(x+u*(r-q)),Math.round(y+v*(r-q)),q<.5?"j":q<1.5?"g":"u");
      }
      if(big && t>.24 && t<.8) put(Math.round(x+u*(r+2)),Math.round(y+v*(r+2)),"g");
    }
  }
  // Small accents are locked to a contact, not a second, looping particle layer.
  function accent(poses,i,c,put) {
    if(c.model==="classic" || c.motion!=="special" || c.effects==="none") return;
    if(c.skin==="knight" && i>=5 && i<=7) {
      // A glint travels up the weapon as the knight absorbs the parry.
      const [x,y]=poses[i].grip, a=poses[i].angle*Math.PI/180;
      const d=lengths[c.weapon]*(.5+.18*(i-5));
      const px=Math.round(x+d*Math.cos(a)), py=Math.round(y+d*Math.sin(a));
      const r=i===5?3:1;
      for(let n=-r;n<=r;n++) {
        put(px+n,py,n?"l":"w");
        put(px,py+n,n?"j":"w");
      }
    }
    if(c.skin==="oni" && i>=17 && i<=21) {
      // The strike lands before the boots. Broken chips skip out to either side.
      const age=i-17;
      const [x]=poses[17].grip;
      const from=x+lengths[c.weapon]-3;
      for(const dir of [-1,1]) {
        const edge=from+dir*(4+age*3);
        for(let k=0;k<5-age;k++) put(edge+dir*k,floor-1,age<2?"j":"u");
        const top=floor-2-[0,4,6,4,0][age];
        put(edge,top,"g");
        if(age<3) put(edge+dir,top-1,"l");
      }
    }
    if(c.skin==="rogue" && i>=5 && i<=8) {
      // Two broken strokes sit behind the trailing heel for the dash.
      const x=poses[i].rear[2]+poses[i].ox;
      for(let k=0;k<6;k++) {
        put(x-3-k,56,k<3?"l":"u");
        if(k<3) put(x-12-k,54,"g");
      }
    }
  }
  function sparks(poses,i,c,put) {
    if(c.effects==="none") return;
    for(const idx of contacts(c)) {
      const age=i-idx;
      if(c.model!=="classic" && c.edits[frameKey(c,idx)]?.off) continue;
      if(age<0||age>4) continue;
      const p=poses[idx], angle=p.angle*Math.PI/180;
      const reach=lengths[c.weapon];
      const x=p.grip[0]+Math.cos(angle)*reach;
      const y=p.grip[1]+Math.sin(angle)*reach;
      const big=c.effects==="bold";
      const rays=idx===36 || (c.motion==="special" && idx===contacts(c).at(-1)) ? [[-2,-3],[2,-4],[4,-2],[3,-1],[-1,-2]] : [[1,-2],[3,-1],[2,1],[-1,2]];
      for(const [a,b] of rays) {
        const t=age+.8;
        const u=Math.round(x+a*t), v=Math.round(y+b*t+.42*t*t);
        put(u,v,age<2?"w":age===2?"g":"u");
        if(big || age===1) put(u-Math.sign(a),v-Math.sign(b),age<2?"l":"g");
      }
      if(age===0) for(let k=-(big?4:2);k<=(big?4:2);k++){
        put(Math.round(x)+k,Math.round(y),"w");put(Math.round(x),Math.round(y)+k,"j");
      }
    }
  }
  function render(config) {
    const c=parse({version:config?.model==="classic"?1:2,config});
    const poses=timing(c).map((_,i)=>solve(c,i));
    const palette=colors(c), hits=[], sockets=[], joints=[];
    const fxLimit=c.model==="classic"?height:floor;
    const left=c.direction==="left";
    const point=(x,y)=>[left?width-1-x:x,y];
    const frames=poses.map((p,i)=>{
      const grid=Array.from({length:height},() => Array(width).fill("."));
      function put(x,y,k) {
        if(x>=0 && x<width && y>=0 && y<fxLimit) grid[y][x]=k;
      }
      function pen(x,y,k) {
        const a=x+p.ox,b=y+p.oy;
        if(a<0 || a>=width || b<0 || b>=fxLimit)
          throw Error("부품이 화면이나 바닥을 벗어나요. 관절 위치나 무기 각도를 조절하세요.");
        grid[b][a]=k;
      }
      trail(poses,i,c,put);
      rigBody.draw(p,c,pen);
      for(const [x,y,k] of p.tool) pen(x,y,k);
      rigBody.glove(p,c,pen);
      sparks(poses,i,c,put);
      accent(poses,i,c,put);
      const e=c.edits[frameKey(c,i)]||{};
      if(!e.off && (e.box || contacts(c).includes(i))) {
        const [x,y,w,h]=e.box || box(p,c);
        hits.push({index:i,x:left?width-x-w:x,y,w,h});
      }
      sockets.push([...point(...p.grip),left?180-p.angle:p.angle]);
      const world=([x,y],dx=0,dy=0)=>point(p.ox+x+dx,p.oy+y+dy);
      const worldJoints={head:world(p.head,14,8),shoulder:world(p.arm),
        elbow:world(p.arm.slice(2)),hand:point(...p.grip),hip:world(p.hip,13,17)};
      if(p.bones) Object.assign(worldJoints,{
        other:world(p.farShoulder),farElbow:world(p.farElbow),far:world(p.far),
        rearHip:world(p.hip,13+p.bones.hips[0],17),frontHip:world(p.hip,13+p.bones.hips[1],17),
        rearKnee:world(p.rear),frontKnee:world(p.front),
        rear:world(p.rear.slice(2)),front:world(p.front.slice(2))
      });
      joints.push(worldJoints);
      return {ms:p.ms,rows:grid.map(row=>(left?row.reverse():row).join(""))};
    });
    const used=new Set(frames.flatMap(f=>f.rows).join(""));
    for(const key of Object.keys(palette)) if(!used.has(key)) delete palette[key];
    const doc={name:[c.skin,c.weapon,c.motion].join("-"),palette,frames};
    const rig={config:c,pivot:[left?width-33:33,floor],hits,sockets};
    if(c.model==="character") rig.skeleton={
      id:c.skin,bones:structuredClone(actors[c.skin].bones),action:label(c),joints
    };
    return {doc,rig,joints,baseMs:poses.map(p=>p.baseMs)};
  }
  function variants(config,count,lockWeapon=false) {
    if(!int(count,1,100)) throw Error("캐릭터 수는 1~100명입니다.");
    const order=(choices,k)=>[k,...Object.keys(choices).filter(x=>x!==k)];
    const kinds=order(skins,config.skin);
    const weapons=order(weapon,config.weapon);
    return Array.from({length:count},(_,i)=>{
      if(!i) return structuredClone(config);
      const skin=kinds[i%5], base=preset(skin), j=Math.floor(i/5);
      const colors=order(metals,skin===config.skin?config.metal:base.metal);
      const fabrics=order(dyes,skin===config.skin?config.dye:base.dye);
      return {...structuredClone(config),skin,weapon:lockWeapon ? config.weapon : weapons[(j+i%5)%5],
        armor:order(armors,base.armor)[Math.floor(j/4)%3],
        cape:order(capes,base.cape)[Math.floor(j/2)%3],metal:colors[j%8],
        dye:fabrics[(j%8+3*Math.floor(j/8))%8],trail:base.trail};
    });
  }
  return {render,parse,preset,variants,actors,frameKey,contacts,actions,label,upgrade,fields,motions,skins,weapon,metals,dyes,trails,colors,impacts,width,height};
})();
