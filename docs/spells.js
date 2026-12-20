// Procedural sprite effects on a native 40px grid. The four shades of each
// material are independent of white glints, cold shadows and cooling embers.
function drawSpell(kind, count = 12) {
  const materials = {
    explosion: "ae2142 ff4724 ff9e11 fff16b",
    fire: "bd2046 ff4826 ff9f16 fff468",
    fireball: "c41e50 ff3c27 ff8e13 fff367",
    lightning: "4b2cbb 675cff 4ddfff dfffff",
    water: "2431a2 096fe3 2cd0f5 a3f9ff",
    ice: "3045aa 3987db 67e4ff d3faff",
    tornado: "38637e 5ba4ac a7e6dc ebffeb",
    portal: "4515a8 7c2ff1 d055ff ffaeff",
    heal: "068766 11c977 87ff91 ebff9c",
    sparkle: "c03e66 ff932b ffd748 ffffae",
    rain: "1a419e 2778d7 64c9ff c0f8ff",
    snow: "6886cc 97c5ec d3ecff f1fdff",
    smoke: "3f3958 605a79 8986a4 b5b9cd",
    magic: "2525b7 5c50f9 44cfff 98ffff",
    slash: "98204e f43859 ff8267 ffe0a1"
  };
  const [a,b,c,d] = materials[kind].split(" ").map(x=>"#"+x);
  const palette = {a,b,c,d,w:"#ffffff",k:"#251837",s:"#62405c"};
  const { PI, sin, cos, round, ceil, floor, sqrt, min, max, abs } = Math;
  const tau = 2*PI;
  const duration = {explosion:740, fire:980, fireball:700, lightning:860, water:960,
    ice:1050, tornado:930, portal:1200, heal:1200, sparkle:980, rain:820, snow:1930,
    smoke:1500, magic:1450, slash:620}[kind];
  const frames = Array.from({length: count}, (_,i)=>{
    const grid = Array.from({length:40},()=>Array(40).fill("."));
    const t = i/count, phase = t*tau;
    function dot(x,y,color) {
      x=round(x); y=round(y);
      if (x>=0 && x<40 && y>=0 && y<40) grid[y][x]=color;
    }
    function disc(x,y,r,color) {
      for (let j=-floor(r); j<=r; j++) {
        const h=floor(sqrt((r+.18)**2-j*j));
        for (let u=-h;u<=h;u++) dot(x+u,y+j,color);
      }
    }
    function line(x,y,u,v,color,r=0) {
      const steps=max(1,ceil(max(abs(u-x),abs(v-y))));
      for(let j=0;j<=steps;j++) disc(x+(u-x)*j/steps,y+(v-y)*j/steps,r,color);
    }
    function arc(x,y,rx,ry,start,end,color,r=0) {
      const n=max(1,ceil((end-start)*max(rx,ry)*1.8));
      for(let j=0;j<=n;j++) {
        const p=start+(end-start)*j/n;
        disc(x+rx*cos(p),y+ry*sin(p),r,color);
      }
    }
    function star(x,y,r) {
      r=round(r);
      if(r<1) return;
      for(let j=-r;j<=r;j++) {
        const q=round(r*(1-sqrt(abs(j)/r))**2*.74);
        for(let u=-q;u<=q;u++) {
          const f=(abs(j)+abs(u))/r;
          dot(x+u,y+j,f>.75?"b":f>.48?"c":f>.2?"d":"w");
        }
      }
    }
    // Stagger particle births deterministically; phase wraps at the loop seam.
    const age = j => (t+j*.618034)%1;
    if(kind==="fire" || kind==="fireball") {
      const shot=kind==="fireball";
      const drift=shot?round(1.5*sin(phase)):0;
      function flame(x,y,color) {
        if(shot) dot(y,19+drift-(x-19),color);
        else dot(x,y,color);
      }
      // Three tongues blend at the base. Their narrower tips trail the
      // traveling wave, exchanging height and splitting into coals.
      for(let layer=0;layer<4;layer++) {
        for(let j=-1;j<=1;j++) {
          const p=phase+j*2.1;
          const len=round((j?17:23)+sin(p)*3-layer*4);
          for(let y=0;y<len;y++) {
            const f=y/len;
            const center=19+j*6+(1+f*2.4)*sin(p-y*.32)*f;
            const width=(j?4.5:7)*(1-f**1.6)*(1-.12*layer);
            for(let dx=-round(width);dx<=round(width);dx++) {
              flame(center+dx,26-y,"abcd"[layer]);
            }
          }
        }
        const radius=10-layer*2;
        for(let y=0;y<=radius;y++) {
          const w=floor(sqrt(radius*radius-y*y));
          for(let dx=-w;dx<=w;dx++) flame(19+dx,26+y,"abcd"[layer]);
        }
      }
      if(shot) disc(27,19+drift,3,"w");
      for(let j=0;j<10;j++) {
        const u=age(j);
        const x=19+(j%2?1:-1)*(6+(j*5%9))+sin(u*5+j)*2;
        flame(x,24-u*22,u<.35?"d":u<.75?"c":"a");
        if(u<.55) flame(x,25-u*22,"b");
      }
    } else if(kind==="explosion") {
      const f=1-(1-t)**3;
      if(t<.5) arc(19,20,18*f,15*f,0,tau,t<.22?"d":"b");
      for(let j=0;j<13;j++) {
        const p=j*2.4, r=(12+j%6)*f;
        const x=19+r*cos(p),y=19+r*sin(p)+t*t*3;
        line(x,y,x-5*(1-t)*cos(p),y-5*(1-t)*sin(p),t<.5?"d":"b");
      }
      for(let layer=0;layer<5;layer++) {
        const r=(1-t)*(3+13*sin(min(1,t*3)*PI/2))-layer*1.5;
        if(r<=0) continue;
        disc(19,20-t*5,r*.91,"abcdw"[layer]);
        for(let j=0;j<8;j++) {
          const p=j*tau/8+.15;
          const dist=(6+j%3)*f*(1-layer*.16);
          disc(19+dist*cos(p),20-t*5+dist*sin(p),r*(.53+j%3*.055),
            t>.52 && layer<2?"ks"[layer]:"abcdw"[layer]);
        }
      }
      if(t<.28) star(19,19,6+t*30);
    } else if(kind==="lightning") {
      const flash=t<.15||t>.35&&t<.54;
      const bend=round(3*sin(phase*2+.3));
      const paths=[[[24,3],[14+bend,14],[22+bend,12],[13,24],[20,22],[16,33]],
        [[15+bend,13],[9,12],[10,16],[4,20]],[[20+bend,15],[30,19],[28,23],[35,26]]];
      if(t<.78) {
        for(let r=2;r>=0;r--) paths.forEach((path,k)=>{
          if(k && (r>0||!flash)) return;
          if(!flash && r>0) return;
          for(let j=1;j<path.length;j++) {
            line(...path[j-1],...path[j],flash?"wda"[r]:"b",r);
          }
        });
      }
      star(16,32,flash?6:3);
      for(let j=0;j<10;j++) {
        const u=age(j);
        dot(16+(j%2?1:-1)*u*15,33-sin(PI*u)*(j%5+4),u>.6?"b":"d");
      }
      arc(16,34,4+10*t,1+2*t,0,tau,"c");
    } else if(kind==="water") {
      // Crown splash, ballistic droplets and a widening surface ripple.
      for(let j=0;j<3;j++) {
        const u=(t+j/3)%1;
        arc(19,31,3+15*u,1+4*u,0,tau,"dcb"[floor(3*u)]);
      }
      for(let j=0;j<9;j++) {
        const u=(t+.13*(j%3))%1;
        const vel=(j-4)*4.2;
        const height=11+(j*11%16);
        for(let z=0;z<=14;z++) {
          const v=max(0,u-z*.02);
          if(u>.42 && z>3) break;
          const x=19+vel*v, y=30-height*4*v*(1-v);
          const r=z<3?1.6:1+z*.12;
          disc(x,y,r,"b"); disc(x,y-.5,r*.65,"c");
          if(!z) dot(x-.5,y-1,"w");
        }
      }
    } else if(kind==="ice") {
      for(const [x,y,dx,h,w] of [[13,32,-10,17,4],[25,32,10,20,4],
        [16,32,-4,24,5],[25,33,3,15,5],[20,35,1,31,6]]) {
        const height=round(h*(.9+.1*sin(phase+x)));
        for(let j=0;j<height;j++) {
          const u=j/height,mid=x+dx*u,span=round(w*min(1,(1-u)*3));
          for(let z=-span;z<=span;z++) {
            const shine=abs(u+.02*z-((t+x*.03)%1))<.04;
            dot(mid+z,y-j,abs(z)===span?"a":shine?"w":z<0?(u>.62?"d":"c"):u>.72?"c":"b");
          }
        }
      }
      star(15,10,3+2*sin(phase)); star(29,21,3-2*sin(phase));
    } else if(kind==="tornado") {
      for(let j=0;j<7;j++) {
        const p=phase+j*.91, x=19+(7-j)*.8*sin(p), y=34-j*4.5;
        const width=3+2*j;
        arc(x,y,width,2+j*.22,0,tau,"a",1);
        arc(x,y,width,2+j*.22,.15,3.7,"b",1);
        arc(x,y,width,2+j*.22,p,p+2.5,"c",1);
        arc(x,y,width,2+j*.22,p+.7,p+2,"d");
      }
      for(let j=0;j<8;j++) {
        const u=age(j);
        dot(19+(11+7*u)*cos(j+phase*2),34-u*26,"b");
      }
    } else if(kind==="portal") {
      disc(19,19,14,"k");
      for(let j=0;j<5;j++) {
        const u=(t+j*.2)%1, r=15-13*u;
        arc(19,19,r,r,0,tau,"a");
        for(let m=0;m<3;m++) {
          const p=phase+u*2.8+m*tau/3;
          arc(19,19,r,r,p,p+1.1,"dcbaa"[floor(5*u)],u<.35?1:0);
        }
      }
      for(let j=0;j<12;j++) {
        const p=tau*j/12-phase, r=16+sin(p*3+phase);
        disc(19+r*cos(p),19+r*sin(p),j%3===0?1:0,j%3===0?"d":"b");
      }
    } else if(kind==="heal") {
      for(let j=0;j<3;j++) {
        const u=(t+j/3)%1;
        arc(19,32-u*8,16-u*5,4,0,tau,"dcb"[floor(u*3)]);
      }
      for(let j=0;j<7;j++) {
        const u=age(j), x=5+(j*19)%30, y=30-u*26;
        star(x,y,3*sin(u*PI));
      }
      const y=17+round(2*cos(phase));
      for(let r=4;r>=1;r--) {
        const color="wdcba"[r];
        line(13,y,25,y,color,r); line(19,y-6,19,y+6,color,r);
      }
      star(24,y-3,2+2*sin(phase));
    } else if(kind==="sparkle") {
      for(const [x,y,r,p] of [[19,19,14,.1],[6,10,5,.4],[31,28,6,.74],[29,7,4,.9],[9,30,5,.23]]) {
        star(x,y,r*(.1+.9*sin(PI*(t+p))**2));
      }
      for(let j=0;j<8;j++) {
        const p=phase+tau*j/8;
        dot(19+15*cos(p),19+15*sin(p),j%2?"c":"d");
      }
    } else if(kind==="rain" || kind==="snow") {
      const rain=kind==="rain";
      for(let j=0;j<(rain?26:39);j++) {
        const u=age(j);
        const x=6+((j*1597)^(j*113))%28+(rain?4*(u-.5):2*sin(phase+j*4));
        const y=rain?2+u*31:2+u*35;
        const color="bcdc"[j%4];
        if(!rain) {
          if(j%7===0) {
            line(x-1,y,x+1,y,"c"); line(x,y-1,x,y+1,"c");
          }
          dot(x,y,color);
        } else if(u<.84) {
          const len=min(2+j%6,y-1);
          line(x-len*.3,y-len,x,y,color);
          dot(x,y,"d");
        } else {
          const a=(u-.84)*6;
          arc(x,34,1+3*a,1,0,tau,"b");
          dot(x-3*a,33-3*sin(PI*a),"c"); dot(x+3*a,33-2*sin(PI*a),"d");
        }
      }
    } else if(kind==="smoke") {
      for(let j=8;j>=0;j--) {
        const u=(j+t)/9;
        const x=19+sin(u*7)*5+u*7, y=34-29*u;
        const r=(3+5*sin(u*PI))*min(1,u*8,(1-u)*6);
        if(r<.6) continue;
        disc(x,y,r,"a"); disc(x+1,y-1,r*.85,"b");
        disc(x+1,y-2,r*.65,"c");
        arc(x+1,y-2,r*.6,r*.6,3.5,5.4,"d");
      }
    } else if(kind==="magic") {
      for(const r of [13,16]) arc(19,19,r,r,0,tau,r===16?"b":"c");
      for(let j=0;j<6;j++) {
        const p=j*PI/3+phase, q=p+tau/3;
        line(19+13*cos(p),19+13*sin(p),19+13*cos(q),19+13*sin(q),j%2?"b":"c");
        star(19+15*cos(p),19+15*sin(p),3);
      }
      star(19,19,4+2*cos(phase));
    } else if(kind==="slash") {
      // A tapered sweep with a fast leading edge, then a trailing afterimage.
      const head=-2.2+3.73*(1-(1-t)**3), tail=head-3.1*sin(PI*(.06+.91*t));
      for(let j=0;j<=90;j++) {
        const u=j/90, p=tail+(head-tail)*u;
        const w=round(6*sin(PI*u)**.8*sin((t+.15)*2.7));
        for(let v=0;v<=w;v++) {
          const r=16-v;
          dot(19+r*cos(p),19+r*sin(p),v===0?"w":"dcba"[min(3,floor(v*4/w))]);
        }
      }
      star(19+16*cos(head),19+16*sin(head),2*(1-t));
      arc(19,19,12,12,tail,tail+.34*(head-tail),"c");
    }
    return {ms:max(20,round(duration/count/10)*10),rows:grid.map(row=>row.join(""))};
  });
  return {name:kind,palette,frames};
}
