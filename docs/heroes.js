// Coordinates are in native pixels. The feet, hands and weapon each follow
// their own motion so the supporting foot stays planted during a weight shift.
function drawHero(kind, action = "idle", count = 12) {
  const coats = {
    wizard:"432469 6840ae a679ec e9bbff",
    archer:"175045 258457 62bb53 b4ec72",
    ninja:"241d42 353361 595880 9796c4",
    rogue:"492041 883958 c95e75 ffab8a",
    skeleton:"51375b 705886 a287b7 d6beda",
    zombie:"394541 5f6846 99aa5e d6d37c",
    robot:"155177 1983a7 33c5d1 98f5ef",
    pirate:"33223d 553552 875071 c47b8f",
    viking:"3c4264 626f9b 97afd4 d8e8ff",
    human:"163878 235eb4 498de4 91d9ff"
  };
  const [a,b,c,d] = coats[kind].split(" ").map(s=>"#"+s);
  const palette = {k:"#211831",v:"#3e3151",a,b,c,d,w:"#fffcec",
    f:"#ffcd96",h:"#ffe4b6",s:"#c06a50",m:"#fa8472",
    l:"#803837",u:"#b85a32",j:"#f2923e",y:"#ffca41",e:"#fff39a",
    q:"#8b8bad",p:"#c5d7e6",z:"#ebf8fa",r:"#b02446",t:"#ff4c41",
    B:"#27604f",G:"#459264",H:"#95d687",I:"#ceef9e",C:"#4efbf6",D:"#1c9dec"};
  const mage = kind==="wizard", bow = kind==="archer", bot = kind==="robot";
  const skull = kind==="skeleton", undead = kind==="zombie", hood = kind==="rogue";
  const ninja = kind==="ninja", pirate = kind==="pirate", axe = kind==="viking";
  const running = action==="run", gait = action==="walk" || running;
  const jump = action==="jump", air = action==="float", wave = action==="wave";
  const strike = action==="attack", ranged = bow || mage || bot || ninja;
  const {round, floor, sin, cos, max, min, PI, abs} = Math;
  const frames = Array.from({length:count},(_,i)=>{
    const grid = Array.from({length:40},()=>Array(48).fill("."));
    const t = i/count, phase = 2*PI*t;
    const unit = i/max(1,count-1);
    function dot(x,y,key) {
      x=round(x); y=round(y);
      if (x>=0 && x<48 && y>=0 && y<40) grid[y][x]=key;
    }
    function plot(x,y,...rows) {
      rows.forEach((r,j)=>[...r].forEach((key,h)=>{if(key!==".")dot(x+h,y+j,key);}));
    }
    function stroke(x,y,u,v,key,n=0) {
      const len = max(1,abs(u-x),abs(v-y));
      for (let j=0;j<=len;j++) {
        const dx=x+(u-x)*j/len, dy=y+(v-y)*j/len;
        for(let h=-n;h<=n;h++) for(let l=-n;l<=n;l++)
          if(h*h+l*l<=n*n+.2)dot(dx+h,dy+l,key);
      }
    }
    function star(x,y,color) {
      plot(x-1,y-1,"."+color+".",color+"w"+color,"."+color+".");
    }
    // Snap the hit to an actual frame even on four-frame clips.
    const impact = round(count*.5);
    const swing = strike ? (i-impact)/count : -1;
    const wind = strike ? max(0,1-abs(swing+.21)*4.7) : 0;
    const hit = strike ? max(0,1-abs(swing)*4) : 0;
    const recover = strike ? max(0,1-abs(swing-.18)*5) : 0;
    const flight = jump ? max(0,1-((unit-.5)/.34)**2) : 0;
    // Linear support phase; the lifted foot swings back on a curved arc.
    const stride = 1 - 4*Math.min(i/count,1-i/count), step = sin(phase);
    const lift = jump ? round(6*flight)-(flight===0?1:0)
      : air ? round(3+2*sin(phase)) : gait ? round((running?2:-1)*cos(2*phase))
      : strike ? round(-wind-hit+recover) : round(.65*sin(phase));
    const x=20+round(2*hit-wind), y=18-lift;
    const drift = round(1.5*sin(phase-.9));
    const blink = !strike && !gait && !jump && i===floor(count*.76);
    const hx=x+(running?2:round(hit-wind)), hy=y;
    const skin = skull?"p":undead?"H":bot?"c":ninja?"b":"f";
    const light = skull?"w":undead?"I":bot?"d":ninja?"c":"h";
    // Loose scarf, cape, hair and quiver are behind the swinging limbs.
    if (ninja || pirate || kind==="human" || skull) {
      const length = running || hit>.4 ? 14 : 10;
      for(let j=0;j<length;j++) {
        const yy=y+4+round(1.2*sin(j*.43-phase)+j*(running?-.24:.1));
        plot(x-4-j,yy,"k","t","r","k");
        if (ninja && j>5) plot(x-4-j,yy+3+round(sin(j*.3+phase)),"r","k");
      }
    } else if (mage || hood || axe) {
      for(let j=0;j<10;j++){
        const u=x-3-j;
        const yy=y+4+floor(j*(running ? .28 : .65))+round(sin(phase-j*.3));
        stroke(u,yy,u,yy+5-(j%3===2?1:0),"k",1);
        stroke(u,yy,u,yy+4-(j%3===2?1:0),j<5?"a":"b");
        dot(u,yy,"c");
      }
    } else if (bow) {
      plot(x-11,y+drift,"rr..yy.","trr.uyy",".ku..k.",".ku..k.","..ku.k.",".kkkkkk","kyyyuuk","kulluuk",".kulluuk",".kulluuk","..kkkkk");
    } else if (bot) {
      plot(x-8,y+5,".kkk","kqcck","kbbbk","kbaak","kvvvk","kkk");
      if(air || flight>.2)plot(x-8,y+11,".CDC",".DCD","..C",drift>0?"..D":"");
    }
    function leg(side) {
      const front = side===1;
      const reach=gait ? round(side*stride*(running?7:5)) : (strike?6:4)*side;
      const heel = gait ? round(max(0,-side*step)*(running?5:3)) : 0;
      const shoeX = 20+reach + (flight || air ? -side : 0);
      const sole = 36-heel-(running?max(0,lift):0)-(air||flight ? lift+round(max(0,side*step)*2) : 0);
      const kneeX = round((x+shoeX)/2+heel*.75), kneeY=sole-4;
      const base = skull?"p":front?"b":"v";
      for(const [ink,n] of [["k",2],[base,1]]) {
        stroke(x+side*2,y+11,kneeX,kneeY,ink,n);
        stroke(kneeX,kneeY,shoeX,sole-2,ink,n);
      }
      if (skull) plot(shoeX-2,sole-2,".kkk.","kppwpk",".kkkk");
      else if (bot) plot(shoeX-2,sole-3,".kkk.","kcdck","kbbbak","kkkkkk");
      else plot(shoeX-2,sole-3,".kkk.","kvqvk",front?"kvuujk":"kvvvuk","kkkkkk");
    }
    leg(-1);
    // The weapon follows the far hand. The free hand crosses in front.
    const handX=x+8+round((gait?stride*2:0)+hit*2-wind*(ranged?1:-1));
    const handY=y+8-round((gait?abs(step)*2:0)+wind*(ranged?2:12)+hit*2)+(undead?-2:0);
    function arm(sx,sy,tx,ty,front) {
      const mx=round((sx+tx)/2), my=round((sy+ty)/2)+1;
      for(const [key,n] of [["k",2],[skull?"p":undead?"G":front?"b":"a",1]]){
        stroke(sx,sy,mx,my,key,n); stroke(mx,my,tx,ty,key,n);
      }
    }
    function fist(tx,ty) {
      plot(tx-2,ty-2,".kkk.","k"+light+skin+skin+"k","k"+skin+skin+skin+"k",".kkk.");
    }
    arm(x+3,y+6,handX,handY,false);
    leg(1);
    if (skull) {
      plot(x-5,y+4,".kkkkkkkkk.","kbbbybbccck","kpppppppppk",".kvvpvvvpk.",".kpppppppk.",".kvvpvvvpk.",".kpppppppk.","..kkkppkk.","....kkk...");
    } else {
      plot(x-5,y+4,".kkkkkkkkk.","kbbccdddcck","kaabbbbbcbk","kabbccccbbk",
        "kabbcccbbbk","kabbccbbbbk","kvvvkyykvvk","kaaabbbbcbk","kabbkkabbak",".kkk..kkkk.");
      if (mage || hood) plot(x-6,y+10,".kbbayyabbk.",".kbbcabbbbk.","kabbcabbbcbk","kbbbyyybbbbk","kkkkkkkkkkkk");
      if (bot) plot(x-2,y+6,".kkkk.","kDDCCk","kDCwwk",".kkkk.");
      if (pirate) plot(x-4,y+6,"kzvzvzvzk","kzvzvzvzk","kzvzvzvzk","krrryyrrk");
      if (axe) plot(x-5,y+4,".kkkkkkkkk.","kzwwpwwzpzk","kpqppqppqpk",".kakkakakk.");
      if (undead) plot(x-2,y+8,"r..v","rr.k","...v");
    }

    // Faces share the same eye line. Headgear and mouths are class-specific.
    const face=(dx,dy,...rows)=>plot(hx+dx,hy+dy,...rows);
    if (bot) {
      face(-8,-7,"....kkkkkkkk....","..kkdccccccckk..",".kddccbbbbbccck.","kdcbbbaaaaaabbck","kcbbkkkkkkkkkkck","kbbkvvvvvvvvvvkk","kabkvkkkkkkkkvkk","kabkvkkkkkkkkvkk","kbbkvvvvvvvvvvkk",".kabkkkkkkkkkkk.",".kaabbppppppbk..","..kkbqqqqqqqk...","....kkkkkkkk....");
      face(-6,-10,".kk.","kyyk",".kk.",".kvk");
      face(-9,-2,".kkk","kcdk","kcbk","kabk",".kkk");
    } else if (skull) {
      face(-7,-7,"....kkkkkkkk...","..kkwwwwwwwwk..",".kzwwwwwwwwwwk.","kzwwwwwwwwwwwwk","kpzwwwwwwwwwwwk","kpzwwwwwwwwwwwk","kppwwkkkkwwkkwk","kpzwwkkkkwwkkwk",".kppwkkkkwwkkwk","..kppwwwkkwwwk.","...kkpwzwwwwwk.","....kqpkpkpkk..",".....kkkkkkk...");
    } else if (mage || ninja || hood || bow) {
      face(-7,-7,".....kkkkkk....","...kkdcccbakk..","..kdccbbbbbbak.",".kdccbbbbbbbak.","kccbbbaaaaaaabk","kcbbaakkkkkkkak","kcbakkvvvvvvvkk","kbbakvvvvvvvvkk","kbbaakvvvvvvvkk",".kaaakvvvvvvvk.","..kaabbkkkkkk..","...kkabbbbakk..",".....kkkkkk....");
      if (bow) face(-4,-3,".kssssssssk","kshhhhhhhfk","kshhhhhhhfk","ksffffffffk",".ksffffffsk","..kasssskk.");
    } else {
      face(-7,-7,".....kkkkkk....","...kkjuuuulk...","..kjujjjuuulk..",".kjuuujulluuk..","kuuulllusssssk.","kullusssfffffsk","kullfshhhhfffhk","klssffhhhhhfffk",".klssfffffffffk","..kssffffffffk.","...kkssffffsk..",".....kkkkkkk...","...............");
      if(undead) face(-7,-7,".....kkkkkk....","...kkHIIHrrk...","..kIIHIIHrrrk..",".kIHHHHHHrrrk..","kHHHGHHHHGGHHk.","kGGHHHHHHHHHHHk","kGGHHHHHHHHHHHk","kBGGGHHHHHHHHHk",".kBGGHHHHHHHHHk","..kBGGHHHHHHHk.","...kkBGGGHHHk..",".....kkkkkkk...");
    }
    if (mage) {
      face(-9,-11,".......kkkkkk......","......kccbbak......",".....kccbaak.......","....kccbbbak.......","...kccbbbbbak......","...kbbybbbybk......","..kbyyyyyyyyyk.....",".kkkbbbbbbbaakkk...","kcccbbbbbbbbbbbakk.","kkkaaaaaaaaaaaaabk.","...kkkkkkkkkkkkkk..");
      face(-3,2,".pqwwwqwp.","kppzppzpk.",".kppzzpk..","..kpppk...","...kpk....","....k.....");
    }
    if (axe) {
      face(-10,-9,".k................k.",".kwk............kwk.",".kzwkkkkkkkkkkkkwzk.",".kpwkddccycbbkkwzpk.","..kpzdcbbecbbbpzpk..","...kqccbbecbbqqkk...","....kyyyyyyyyyyk....","....kakkkkkkkkak....");
      face(-5,1,"kljjjjujjuukk","kulljuuuujuk.",".kulllullluk.","..kluuuuluk..","...klululk...","....kkkkk....");
    }
    if (pirate) {
      face(-9,-9,"......kkkkkk.......","....kkbbbbabkk.....","...kbbbpwwpbbak....","kkkbbbpwkkwpbbakkk.","kbccbbbwppwbbbbbakk","kbbbbbbbppbbbbbaak.",".kkyyyyyyyyyyyyk...","..krrtttttrrrrk....");
      face(-7,-2,"krrk.","krtk.","krk..");
    }
    if (ninja) {
      face(-7,-4,"krrtttttttttrrk","krrrtttqttttrrk",".kaakkkkkkkkkk.");
      face(-3,1,".kaabbbbakk","..kaabbakk.","...kkkkk...");
    }
    if (hood) face(-4,-6,"....yk.....","...yeyk....","....yk.....");
    if (bow) face(-9,-9,".tty..",".ttty.","..tty.",".k.yu.","..k.u.","...ky.");
    if (kind==="human") face(-7,-8,"...kk..kkk....","..kjukkuuukk..",".kujujjjuuukk.","kjuuljuuuuluuk",".kuullulllulk.","..kulkuk.k....");
    if (!skull) {
      const eye = mage || hood ? "y" : bot ? "C" : ninja?"w":"k";
      for (const dx of [-1,4]) {
        if (blink) face(dx,-1,eye+eye);
        else face(dx,-2,eye+eye,eye+eye,eye+eye);
      }
    } else if(!blink) { face(-1,0,"r"); face(5,0,"r"); }
    if (pirate) face(-3,-3,"kkk..","kkkk.",".kkk.","..kk.");
    if (undead) face(-1,1,".kkkkk","kwwrrk","kkkrk.");
    if (kind==="human" || bow) face(-3,1,"mm....mm","...kk...");

    if (bow) {
      const pull = round(6*wind);
      stroke(handX+1,handY-8,handX-3-pull,handY,"p");
      stroke(handX-3-pull,handY,handX+1,handY+8,"p");
      for(let n=-8;n<=8;n++) {
        const offset=round(4*(1-(n/8)**2));
        plot(handX+offset,handY+n,"kjlk");
      }
      if (swing<.26) {
        const end=swing<0 ? handX+11-pull : 40+round(swing*99);
        const ay=swing<0 ? handY : 24;
        stroke(end-15,ay,end-2,ay,"u");
        plot(end-16,ay-1,"rt","uur","rt");
        plot(end-3,ay-2,"p...","zpk.","wzpk","zpk.","p...");
      }
    } else if (mage) {
      const dx=round(wind*-4+hit*6);
      const topX=handX+2+dx, topY=handY-10+round(hit*6);
      stroke(handX-round(dx/2)-1,handY+7,topX,topY,"k",1);
      stroke(handX-round(dx/2)-1,handY+7,topX,topY,"u");
      plot(topX-3,topY-4,"...k...","..kek..",".kywyk.","kywwwyk",".kyeyk.","..kuk..","..kyk..","...k...");
      if (strike && swing>-.35 && swing<.27) {
        const fx = swing<0 ? topX+4 : 39+round(swing*43);
        const fy = swing<0 ? topY : y+1;
        if (swing<0) star(fx,fy,"y");
        else plot(fx-6,fy-4,"..t...tt.",".ttjttjjk","..tjjyyyt","ttjyywwejt",".ttjywwejt","..ttjeyyjt","....tjjjt.",".....ttt..");
      } else if (i%4===1) star(topX+3,topY-4,"e");
    } else if (bot) {
      plot(handX-4,handY-3,".kkkkkkk.","kccddcbkk","kbbcbakCk","kabbakCCk","kabbakDCk",".kkkkkkk.");
      if (strike && swing>=0 && swing<.24) {
        for(let n=handX+5;n<48;n++) plot(n,handY-2,"D","C","w","C","D");
        star(handX+6,handY,swing===0?"w":"C");
      }
    } else if (ninja) {
      const fx=swing<0 ? handX+1 : 34+round(swing*71);
      if (swing<.28) {
        const fy=swing<0 ? handY-2 : 22;
        if (i%2 && swing>=0) plot(fx-3,fy-3,"p....q",".zp.pq","..zkq.","..qkz.",".pq.pz","q....p");
        else plot(fx-3,fy-3,"...z...","...zp..","..pqp..","zpqkqpz","..pqp..","..pz...","...z...");
      }
    } else if (!undead) {
      const angle = (strike ? -1.07-wind*1.65+hit*1.04+recover*.95 : -1.08-.10*sin(phase));
      const dx=cos(angle),dy=sin(angle), length=hood?7:axe?10:12;
      const tx=handX+round(length*dx),ty=handY+round(length*dy);
      if (swing>=0 && swing<.22) {
        const arc=length+8;
        for(let n=0;n<27;n++) {
          const theta=angle-1.55+n*.06;
          const radius=arc*(.7+.3*n/26);
          const u=x+2+round(radius*cos(theta)),v=y+6+round(radius*sin(theta));
          dot(u,v,"C");
          if(n>9)dot(u-1,v+1,"z");
          if(n>18)dot(u-2,v+1,"D");
        }
      }
      stroke(handX-2*dx,handY-2*dy,tx,ty,"k",axe?1:2);
      stroke(handX-2*dx,handY-2*dy,tx,ty,axe?"u":"p",axe?0:1);
      if(axe) plot(tx-4,ty-4,"..kk..kk.","kzppkkqpk","kwzppypzk","kzpquyqpzk","kzpquyqpzk","kppqkkqpk",".kpk..kk.","..k......");
      else {
        stroke(handX+2*dx,handY+2*dy,tx,ty,"w");
        stroke(handX+3*dx-3*dy,handY+3*dy+3*dx,handX+3*dx+3*dy,handY+3*dy-3*dx,"k",1);
        stroke(handX+3*dx-3*dy,handY+3*dy+3*dx,handX+3*dx+3*dy,handY+3*dy-3*dx,"y");
        if(pirate)plot(tx-1,ty-3,"..kk","..kz",".kzp","kpzk");
      }
    } else if (swing>=0 && swing<.22) {
      for(let j=0;j<3;j++) stroke(handX+3+j*2,handY-6,handX+1+j*2,handY+3,j===1?"I":"H");
    }
    if (!bot) fist(handX,handY);
    const nearX=bow&&strike ? handX-3-round(6*wind) : wave ? x-10+round(2*cos(phase*(count>6?2:1)))
      : x-5+round(gait?-stride*5:undead?8+5*hit:air||flight?-4:2*wind-hit*3);
    const nearY=bow&&strike ? handY : wave ? y-2+round(sin(phase*2))
      : y+10-round(gait?3*abs(stride):flight*6+hit*2+(undead?4:0)+(air?3:0));
    arm(x-4,y+6,nearX,nearY,true);
    plot(x-6,y+4,".kkk.","kcdck","kabbk",".kkk.");
    if (pirate && !wave) plot(nearX-2,nearY-1,".kkk.","kqk..","kpkkk","kzppk",".kkk.");
    else {
      fist(nearX,nearY);
      if (wave) plot(nearX-2,nearY-3,"k"+skin+"k"+skin+"k");
    }
    const speed={idle:130,walk:80,run:50,jump:70,float:90,wave:90,attack:60};
    const ms=strike ? (i===impact?100:abs(swing+.2)<.06?90:abs(swing)<.19?40:60) : speed[action];
    return {ms,rows:grid.map(row=>row.join(""))};
  });
  const used=new Set(frames.flatMap(f=>f.rows).join(""));
  for (const key of Object.keys(palette)) if (!used.has(key)) delete palette[key];
  return {name:kind+"-"+action,palette,frames};
}
