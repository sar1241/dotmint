// The preview is a 240 × 150 tile. Everything, including round arches and
// cloud edges, is filled with integer spans so enlargement preserves the grid.
const pixelVista = (() => {
  const palettes = {
    dusk: [
      "22254f 303465 40427c 55518f 705fa2 8f6fb0 b480b7 d48cb5 ef99a9 ffa796 ffbc93 ffd5a1",
      "685792 956dae bb79a9 e68da8 fba79f ffc19d ffe1ac fff5d6",
      "cb86a6 ad79a5 876c9f 6d649b 56588d 424a7c 343d6a 263258",
      "282c50 35406b 454c78 545382 736194 a17899",
      "41729c 5e9fb5 82c6ce b1e3d7 ffc68c fff3bc",
      "11192f 172341 213153 2b4662 2d5a69 397b7c 4e9c8a 6cc198",
      "2a5264 2e736f 339383 54b895 86dba1 c7efb4",
      "9a4e73 dc6377 ff936f ffc076 c998ed f9d2e4",
      "111629 191f38 242c47 303c56 3e5163 5a7177"
    ],
    grove: [
      "356685 3c7991 468e9f 55a0a8 6ab4b5 84c6b5 a2d9b7 b9e4bb d3edb8 e4efb4 f0efaf fff4b9",
      "86c5b0 a5d7b6 bddfbb d5edc6 e8f2c5 f9f5c4 fff7ce fffff0",
      "baca93 90bf96 69a69a 50928e 427c83 346473 2c5260 214249",
      "1e383f 2b4c51 38635f 4b7869 64906e 8ba468",
      "337793 52aeb5 84dfd1 c3f6db fdda84 fff3bc",
      "0e222c 113137 18413e 22574a 346b4d 52884e 75a257 a4c85c",
      "2f583e 467641 649a49 8ebd53 bbdc6b e4ed8e",
      "a15152 e86652 ffa046 ffd669 aba2ec f7edc0",
      "0e1926 15282e 203738 2e4b42 466354 708362"
    ]
  };

  function landscape(ctx, grove) {
    const inks = palettes[grove ? "grove" : "dusk"].join(" ").split(" ").map(s => "#" + s);
    const rect = (i,x,y,w=1,h=1) => {
      ctx.fillStyle = inks[i];
      ctx.fillRect(x,y,w,h);
    };
    const bar = (i,x,y,x2) => rect(i,x,y,x2-x+1);
    function ray(i,x,y,u,v) {
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for(let j=0;j<=n;j++) rect(i,x+Math.round((u-x)*j/n),y+Math.round((v-y)*j/n));
    }
    function oval(i,x,y,w,h=w) {
      for(let j=-h;j<=h;j++) {
        const r=Math.floor(w*Math.sqrt(Math.max(0,1-j*j/(h+.3)**2)));
        bar(i,x-r,y+j,x+r);
      }
    }
    function ridge(i,points,bottom=120) {
      for(let j=1;j<points.length;j++) {
        const [a,b]=points[j-1], [u,v]=points[j];
        for(let x=a;x<u;x++) {
          const y=b+Math.round((x-a)*(v-b)/(u-a));
          rect(i,x,y,1,bottom-y+1);
        }
      }
    }
    // Deterministic irregular clusters on the rocks, grass and ivy.
    let seed = 8729;
    function pick(n) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return Math.floor(n*seed/4294967296);
    }

    // Slow bands of light, a crescent above the far bank and flat cloud shelves.
    [0,6,12,18,24,29,34,39,44,49,55,61].forEach((y,i)=>rect(i,0,y,240,100-y));
    for(const [x,y] of [[12,17],[25,5],[47,16],[68,4],[81,22],[99,9],[113,18],[139,6],
        [149,17],[154,5],[190,10],[211,26],[221,5],[237,12],[62,24],[106,29],[132,26]]) {
      rect(grove?18:6,x,y);
    }
    for (const [x,y] of [[28,13],[77,14],[121,8],[143,22],[201,15],[92,29]]) {
      const light=grove?15:7;
      rect(light,x-1,y,3,1); rect(light,x,y-2,1,5); rect(19,x,y);
    }
    if(grove) {
      oval(15,164,31,19); oval(17,164,31,16); oval(19,164,31,13);
    } else {
      for(let y=-12;y<=12;y++) for(let x=-12;x<=12;x++) {
        const outer=x*x+y*y, inner=(x-5)**2+(y+4)**2;
        if(outer<149 && inner>126) rect(outer<125 && inner>148 ? 19:18,167+x,22+y);
      }
    }
    function cloud(x,y,w,h,base) {
      const r=Math.floor(w/5);
      const cap=(u,v,a,b)=>{
        oval(base+2,u,v-1,a,b);
        oval(base,u-1,v,a,b);
      };
      cap(x+r,y-2,r,Math.max(1,h>>2));
      cap(x+2*r,y-Math.ceil(h*.45),r+1,Math.ceil(h*.55));
      cap(x+3*r,y-Math.floor(h*.28),r+2,Math.ceil(h*.39));
      cap(x+4*r,y-1,r,Math.ceil(h*.24));
      bar(base,x-4,y,x+w+3);
      bar(base+1,x+r,y+1,x+w-r);
      bar(base+2,x+w-5,y-2,x+w+6);
      bar(base+1,x-7,y+2,x+3);
      if(h>8) {
        oval(base+1,x+r*2+2,y-h+1,r-2,2);
        bar(base+1,x+r,y-h+3,x+r*2+1);
        bar(base+1,x+r*3+2,y-3,x+r*4);
      }
      bar(base+2,x+w+9,y-2,x+w+12);
    }
    cloud(-14,27,63,13,12); cloud(45,36,41,7,13);
    cloud(192,32,68,16,12); cloud(171,39,45,6,13);
    cloud(-23,46,57,10,14); cloud(22,49,52,8,15);
    cloud(148,53,48,7,15); cloud(187,49,80,10,14);
    for (const [x,y,w,k] of [[62,26,13,13],[83,42,22,16],[107,39,8,15],[113,48,20,17],
        [128,47,12,17],[138,37,16,14],[160,36,13,14],[167,35,5,14],[193,44,15,16],
        [34,55,31,18],[66,57,12,18],[76,56,9,18],[128,58,37,18]]) rect(k,x,y,w);

    function pine(x,y,h,k) {
      rect(k,x,y-h,1,h);
      for(let n=2;n<=5;n++) {
        const w=Math.max(1,Math.round(n*h/27)), v=y-h+Math.round(n*h/6);
        ridge(k,[[x-w,v],[x,v-Math.floor(h/4)],[x+w+1,v+1]],v);
        rect(k,x-w+1,v+1,Math.max(1,w-1));
      }
    }
    function tower(x,y,w,h,k,roof) {
      const a=x-w, b=x+w, peak=y-h;
      rect(k,a,peak,w*2+1,h);
      rect(k-1,b-1,peak+1,2,h-1);
      bar(k+1,a-1,peak,b+1);
      bar(k+1,a-1,peak+2,b+1);
      if(roof) {
        ridge(k+1,[[a-1,peak],[x,peak-w*2-3],[b+2,peak+1]],peak);
        rect(k+1,x,peak-w*2-7,1,6);
        bar(k+1,x+1,peak-w*2-6,x+4);
        bar(k+1,x+1,peak-w*2-5,x+2);
      } else {
        for(let j=a-1;j<=b+1;j+=3) rect(k,j,peak-2,2,2);
      }
      if(h>8) rect(38,x,peak+4,1,3);
      if(h>15) {
        bar(k+1,a-1,peak+10,b+1);
        rect(38,x-1,peak+13,1,2); rect(38,x+1,peak+13,1,2);
      }
    }
    // Castle spires and cliffs lead down to a lake of mist in the middle.
    ridge(20,[[0,61],[33,53],[45,58],[58,55],[66,61],[79,60],[90,65],[99,62],
      [111,67],[129,61],[141,63],[159,53],[178,55],[220,42],[240,47]]);
    ridge(21,[[0,46],[39,62],[69,62],[87,71],[97,70],[121,74],[135,71],[147,69],
      [164,60],[177,63],[197,49],[212,52],[230,47],[240,50]]);
    tower(196,67,3,23,22,true);
    tower(204,69,5,18,22,false);
    tower(214,62,3,30,23,true);
    tower(220,65,2,18,22,true);
    tower(181,71,2,16,21,true);
    tower(80,78,2,17,22,true); tower(85,77,2,12,22,false);
    ridge(22,[[0,47],[40,63],[51,66],[63,63],[79,72],[94,76],[105,80],
      [131,81],[145,77],[157,76],[175,66],[189,66],[200,59],[226,53],[240,54]]);
    ridge(23,[[0,53],[51,69],[75,76],[89,83],[115,88],[135,87],[162,79],
      [174,79],[195,67],[224,61],[240,54]]);
    for (let i=0;i<12;i++) {
      pine(67+pick(24),82,5+pick(9),23);
      pine(160+pick(32),79,5+pick(8),23);
    }
    ridge(24,[[0,56],[29,66],[54,74],[71,80],[84,93],[112,96],[142,97],
      [160,91],[173,83],[194,81],[209,73],[240,61]]);
    rect(23,0,97,240,24);
    for (const [x,y,w] of [[79,99,16],[141,101,24],[136,102,11],[92,106,11],[119,110,18],[153,113,24]]) rect(22,x,y,w);
    for(const [x,y] of [[65,40],[71,43],[78,42],[145,31],[151,28]]) {
      rect(24,x,y); rect(24,x-2,y-1,2); rect(24,x+1,y-1,2);
    }

    function vine(x,y,h,k) {
      let u=x;
      for(let j=0;j<h;j++) {
        if(j%4===2) u+=pick(3)-1;
        rect(k,u,y+j);
        if(j%3===1 && j<h-1) rect(k+pick(2),u+(pick(2)?1:-1),y+j,1,2);
      }
      rect(k+1,u,y+h);
    }
    // The broken viaduct is built from voussoirs, capstones and fluted piers.
    function arch(x,y,r) {
      for(let j=-r;j<=r;j++) {
        const bottom=y+8+r-Math.round(Math.sqrt(r*r-j*j));
        rect(30,x+j,y,1,bottom-y+1);
        rect(29,x+j,bottom-3,1,4);
        rect(32,x+j,bottom-4);
        if(j%5===0) rect(28,x+j,bottom-3,1,3);
        rect(28,x+j,bottom);
      }
      rect(31,x-2,y+2,5,5); rect(32,x-1,y+3,3,5); rect(29,x,y+8,1,2);
      rect(29,x-r,y+3,r*2,1);
    }
    function pier(x,y,w) {
      const h=116-y;
      rect(28,x-w,y,2*w+1,h);
      rect(30,x-w+1,y,2*w-2,h);
      rect(31,x+w-1,y,2,h);
      rect(29,x-w+2,y+4,1,h-5);
      for(let a=y+6;a<113;a+=11) rect(29,x-w+1,a,w*2-1);
      for(let a of [y+2,y+22,y+47]) {
        rect(28,x-w-2,a,w*2+5,3); rect(31,x-w-2,a,w*2+5);
        rect(30,x-w-1,a+1,w*2+3);
      }
      rect(33,x+w,y+3,1,9);
      // A hollow lozenge is cut into each upright.
      for(let n=0;n<6;n++) {
        const dx=[0,1,2,2,1,0][n];
        rect(28,x-dx,y+10+n);
        rect(32,x+dx,y+10+n);
      }
      rect(33,x,y+12,1,2); rect(29,x,y+16,1,4);
      rect(28,x-1,y+28,3,11); rect(32,x+2,y+28,1,11);
      rect(31,x,y+27,1,1); rect(33,x,y+29,1,2);
    }
    function cornice(x,y,w) {
      rect(28,x,y,w,4); rect(31,x,y+1,w,1); rect(33,x,y,w,1);
      for(let u=0;u<w;u+=6) rect(29,x+u,y,1,2);
      for(let u=0;u<w;u+=2+pick(5)) {
        const h=pick(4);
        if(h) rect(26,x+u,y-h,2+pick(3),h);
        if(pick(4)===0) vine(x+u,y+1,4+pick(11),44);
      }
    }
    arch(13,47,15); arch(50,47,16);
    pier(31,47,5); pier(69,47,4);
    cornice(-2,46,77); cornice(3,42,30);
    rect(30,62,40,8,6); rect(32,62,40,8); rect(30,63,38,5,2);
    rect(29,65,44,5); rect(28,67,41,1,3);
    arch(196,68,17); arch(234,68,15);
    pier(177,68,4); pier(215,68,5);
    cornice(172,67,73); cornice(211,64,29);
    rect(30,172,62,8,5); rect(32,172,62,8); rect(29,178,63,2,4);
    vine(72,47,18,44); vine(173,68,13,44);
    if(!grove) {
      for(const [x,y] of [[31,42],[60,46],[65,38],[174,62],[202,67],[218,64]]) {
        oval(26,x,y-1,4,1); oval(45,x-2,y-2,2,1);
        rect(46,x-1,y-3,3); rect(43,x-4,y-1,4);
      }
    }
    function waterfall(x,y,w) {
      rect(34,x,y,w,112-y);
      for(let i=0;i<w;i++) {
        const k=i===1?37:i===0||i%3===0?35:36;
        rect(k,x+i,y,1,105-y-pick(9));
        rect(k-1,x+i,y+4+pick(17),1,1+pick(7));
        rect(k-1,x+i,y+24+pick(14),1,2+pick(3));
      }
      rect(36,x-1,y,w+2); rect(37,x,y-1,w);
      for(let i=0;i<11;i++) oval(34+pick(3),x+pick(w+8)-4,103+pick(6),1+pick(3),2);
      for(let i=0;i<9;i++) rect(36,x+pick(w+8)-4,92+pick(12));
    }
    waterfall(18,46,5); waterfall(24,46,2); waterfall(184,67,5);
    if(grove) {
      for(const [x,y] of [[30,45],[56,47],[66,40],[169,67],[179,62],[214,65],[206,67]]) {
        oval(45,x,y-1,5,2); oval(46,x+2,y-3,4,2);
        for(let j=0;j<3;j++) vine(x-2+j*3,y,4+pick(17),45);
      }
    }

    for(const [x,y,h] of [[4,109,46],[13,114,31],[34,109,30],[48,118,27],[56,111,22],
        [59,107,18],[74,109,26],[83,110,14],[152,109,12],[159,112,24],[166,110,17],
        [202,114,36],[208,109,39],[221,114,27],[232,112,48]]) pine(x,y,h,25);
    ridge(25,[[0,89],[14,103],[22,109],[36,103],[55,99],[79,106],[91,114],[120,116],
      [145,116],[154,110],[171,106],[187,110],[207,101],[229,90],[240,88]]);
    ridge(26,[[0,88],[15,107],[38,109],[57,103],[78,114],[108,119],[143,119],
      [160,114],[181,112],[195,115],[218,99],[240,93]]);
    function bough(x,y,w,h,k) {
      oval(k,x,y,w,h);
      for(let i=0;i<w;i++) {
        const dx=pick(w*2)-w, dy=Math.round(h*Math.sqrt(1-(dx/w)**2));
        const r=1+pick(4);
        oval(k+1,x+dx,y-dy,r,1+pick(3));
        if(i%3===1) rect(k+2,x+dx-1,y-dy-2,2+pick(3));
      }
    }
    for(const direction of [1,-1]) {
      const x=n=>direction===1?n:239-n;
      for(const [u,v,w,h] of [[4,98,14,10],[14,107,11,8],[34,112,12,6],[49,115,9,4]]) {
        bough(x(u),v,w,h,42);
      }
      pine(x(2),112,69,41); pine(x(11),109,29,41);
      if(grove) {
        ray(41,x(3),105,x(15),0); ray(41,x(5),105,x(17),0);
        ray(41,x(11),42,x(37),12); ray(41,x(12),42,x(38),12);
        ray(41,x(27),25,x(62),11);
        // Oak boughs are stepped in three depths, with sunlit leaf tips.
        const clumps=direction===1
          ? [[5,19,12,14],[18,10,18,12],[39,7,14,9],[56,0,12,6],[73,-2,10,5]]
          : [[6,11,14,13],[24,5,12,9],[45,1,17,6],[61,-2,8,4]];
        for(const [u,v,w,h] of clumps) {
          for(let j=0;j<2;j++) vine(x(u+pick(w)),v+h,4+pick(13),43);
          oval(42,x(u),v,w,h);
          for(let j=-w;j<=w;j+=2) {
            const y=v+Math.floor(h*Math.sqrt(1-(j/w)**2));
            const a=x(u+j);
            oval(43,a,y,3+pick(3),2+pick(4));
            rect(46,a,y+4,2); rect(45,a-1,y+3,4);
            if(j%3) rect(46,a+2,y+6,1+pick(2));
          }
          bough(x(u),v,w,h-2,42);
          for(let j=0;j<10;j++) oval(41,x(u+pick(w*2)-w),v-2+pick(h)-Math.floor(h/2),3+pick(7),2+pick(5));
          for(let j=0;j<6;j++) rect(43,x(u+pick(w*2)-w),v+pick(h),2+pick(3));
        }
      }
      for(let i=0;i<15;i++) {
        const u=pick(69), y=119-pick(5)-Math.floor((69-u)*.22);
        bough(x(u),y,3+pick(6),3+pick(4),i%2?41:40);
      }
      for(let i=0;i<22;i++) {
        const u=8+pick(69), h=3+pick(12), b=x(u), a=120-h;
        const z=pick(3)-1;
        ray(45,b,121,b+z,a);
        ray(46,b,a+6,b+3,a+3); rect(45,b+2,a+4,2);
        ray(44,b,a+4,b-3,a+2); rect(45,b-3,a+2,2);
        if(i%2) {
          const c=pick(2)?55:58;
          rect(c,b+z-1,a,3,2); rect(c+1,b+z,a-1,2,2);
          rect(57,b+z,a);
        }
      }
      for(let i=0;i<9;i++) {
        const u=x(12+pick(70)), v=90+pick(23);
        rect(i%2 ? 52:38,u,v);
        if(i===3) rect(39,u-1,v,2);
      }
    }

    // Contact is exactly row 121. Recessed joints, moss, warm reflected edges.
    rect(60,0,121,240,29);
    function slab(x,y,w,h) {
      const k=61+pick(2);
      rect(k,x,y,w-1,h-1); rect(63,x+1,y,w-3,1);
      rect(61,x+1,y+h-3,w-2,2);
      rect(60,x+w-1,y,1,h); rect(60,x,y+h-2);
      rect(60,x+w-2,y+h-2); rect(63,x+1,y+1,1,2);
      rect(k+1,x+2+pick(4),y+2,3+pick(5));
      if(pick(2)) rect(60,x+w-4,y,2);
    }
    for(let j=0;j<3;j++) {
      let x=-6-pick(16);
      while(x<240) {
        const w=13+pick(14);
        slab(x,127+9*j,w,9);
        x+=w;
      }
    }
    rect(61,0,127,240,2); rect(60,0,126,240);
    rect(63,0,123,240,3); rect(64,0,124,240);
    for(let x=0;x<240;x+=15+pick(10)) {
      rect(61,x,123,1,3); rect(65,x+1,124,4+pick(5));
    }
    rect(50,0,121,240,2); rect(52,0,121,240);
    for(let x=0;x<240;x+=2+pick(5)) {
      const h=pick(4);
      rect(51+pick(3),x,121,2+pick(5));
      rect(49,x,123,2+pick(4),h);
      rect(50,x,122,1+pick(3),1+pick(2));
      if(x<78 || x>165) {
        rect(49,x,120,3); rect(50,x+1,118+pick(2),1,3);
        rect(51,x+2,119+pick(2),2);
        if(h===3) vine(x+1,124,4+pick(14),48);
      }
    }
    for(const x of [15,38,54,72,168,183,221,236]) {
      vine(x,123,10+pick(16),48); vine(x+3,123,3+pick(13),49);
    }
  }

  // Cache both native tiles independently of the caller's display scale.
  const tiles = new Map();
  function draw(ctx,theme="dusk") {
    const grove=theme==="grove";
    const doc=ctx.canvas?.ownerDocument;
    if(!doc) return landscape(ctx,grove);
    if(!tiles.has(grove)) {
      const tile=doc.createElement("canvas");
      tile.width=240; tile.height=150;
      landscape(tile.getContext("2d"),grove);
      tiles.set(grove,tile);
    }
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(tiles.get(grove),0,0);
    ctx.restore();
  }
  return {draw};
})();
