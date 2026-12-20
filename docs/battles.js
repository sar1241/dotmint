// Stage both attacks facing right, then restore the goblin's left-facing pose.
function drawBattle(kind, action, knight, goblin) {
  const monster = kind === 'goblin';
  const cast = action === 'fireball';
  const actor = monster ? goblin : knight;
  const source = actor.frames[0].rows;
  const body = monster
    ? source.slice(27, 52).map(row => [...row.slice(3, 34)].reverse().join(''))
    : source.slice(1, 23);
  const width = cast ? 64 : 52, height = 36, floor = 32;
  const palette = { ...actor.palette };
  // Extra ink symbols are shared across both input palettes.
  Object.assign(palette, {
    A:'#201939', D:'#514584', L:'#356cc1', M:'#4bcaf6', T:'#abf4ff',
    R:'#ad2444', V:'#fc422a', O:'#ff8720', Q:'#ffd24c', Z:'#fff599',
    u:'#9088bc', j:'#593026', l:'#c46834'
  });
  const shield = [
    '....AAA....','..AAZZQAA..','AAZZQQQQOAA','AZQDDLLLDOA',
    'AQDLMMLLDOA','AQDLMZMLDOA','AOQLZZZLDOA','AOQQZZZLDOA',
    'AOQLZZZLDOA','AOLDLZLLDOA','.AOLDLLDOA.','.AOLDLLDOA.',
    '..AOLDLOA..','...AOQQA...','....AOA....','.....A.....'
  ];
  const flame = [
    '......O..','....V.QV.','..V.OOOOV','..VOQQQQV',
    '.VOQQZZQOV','VOOQZwwZOV','.VOQZwwZOV','..VOQZZQOV',
    '.VVOQQQOV','..VVOOOV','....VVV'
  ];
  const glove = monster
    ? ['..zzzz.', 'zzNHHGz','zHHGGGz','zBGWzWz','zzzzJz','...zz.']
    : ['..kkkk.', 'kkycdck','koycbak','kakbbak','.kkkkk.'];
  const poses = cast ? [
    // hold, body lean, crouch, hand x, hand y, fire x, fire y, radius
    [180,0,0,27,25], [90,-1,1,26,24,29,20,1], [90,-2,1,25,23,28,18,2],
    [90,-2,1,24,22,27,16,3], [80,-2,1,24,22,27,15,4],
    [120,-2,1,24,22,28,15,5], [60,0,0,27,21,31,14,5],
    [50,2,-1,32,20,38,18,5], [50,1,0,32,21,43,19,5],
    [50,0,1,31,22,49,19,5], [50,-1,1,30,22,56,19,5],
    [60,-1,1,29,22,64,19,4], [70,-1,1,28,23,72,19,3],
    [90,0,0,27,24], [110,0,0,27,25]
  ] : [
    // hold, body lean, crouch, shield x/y, incoming arrow tip x/y
    [180,0,0,25,17], [80,-1,1,25,16], [70,0,1,26,13,50,12],
    [60,1,0,28,11,45,15], [50,1,0,29,11,39,18],
    [100,-1,1,27,12,37,19], [60,-2,2,26,13], [60,-2,2,26,13],
    [70,-1,1,27,12], [100,0,1,28,12], [90,0,0,27,13],
    [90,0,0,25,15], [110,0,0,25,16]
  ];
  const frames = poses.map(([ms,lean,bend,x,y,fx,fy,radius],i) => {
    const grid = Array.from({length:height}, () => Array(width).fill('.'));
    function dot(u,v,key) {
      if (u>=0 && u<width && v>=0 && v<height) grid[v][u] = key;
    }
    function draw(u,v,rows) {
      rows.forEach((row,j) => [...row].forEach((key,h) => {
        if (key !== '.') dot(u+h,v+j,key);
      }));
    }
    function spark(u,v,color) {
      dot(u,v,'w');
      for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) dot(u+dx,v+dy,color);
    }
    // Anchor the shoes and distribute the lean through the waist and knees.
    const base = monster ? 3 : 7;
    for (let row=0;row<body.length-bend;row++) {
      const inset = body.length-bend-row-1;
      const part = Math.round(lean*Math.min(1,inset/5));
      const src = inset < 3 ? body.length-1-inset : Math.min(row,body.length-4);
      draw(base+part,floor-inset,[body[src]]);
    }
    if (cast) {
      if (i>0 && i<7) { x+=3; fx+=3; }
      const elbow = 23 + lean;
      for (let j=elbow;j<x;j++) {
        const v = Math.round(25 + (y-25)*(j-elbow)/(x-elbow));
        draw(j,v-1,monster?['z','H','G','B','z']:['k','b','a','v','k']);
      }
      draw(x-3,y-2,glove);
      if (radius) {
        if (i>=7) {
          const trail = Math.min(19,(i-6)*4);
          for (let j=2;j<trail;j++) {
            const reach = trail-j;
            dot(fx-j,fy+(j%3===0?1:0),reach>6?'Q':'O');
            if (reach>3) dot(fx-j,fy-1,'O');
            if (reach>6) dot(fx-j,fy+1,'V');
            if (reach>8) dot(fx-j,fy-2,'V');
          }
          for (let j=0;j<6;j++) {
            dot(fx-5-j*2,fy+(j%2?1:-1)*(3+(i+j)%3),['V','O','Q'][j%3]);
          }
        } else {
          for (let j=0;j<4;j++) {
            const a = i*0.75+j*Math.PI/2;
            const gap = radius+3;
            dot(fx+Math.round(gap*Math.cos(a)),fy+Math.round(gap*Math.sin(a)),j%2?'Q':'O');
          }
        }
        if (radius===5) {
          draw(fx-5,fy-5,flame);
          dot(fx-2+i%4,fy-5-i%2,'O');
          dot(fx+2-i%2,fy-6-i%3,'Q');
          if (i===6) spark(fx+4,fy-3,'Z');
        } else {
          for (let j=-radius;j<=radius;j++) for (let h=-radius;h<=radius;h++) {
            const d = Math.hypot(j,h);
            if (d<=radius) dot(fx+h,fy+j,['V','O','Q','Z','w'][Math.min(4,Math.floor((radius-d)*1.6))]);
          }
        }
      }
    } else {
      draw(x-3,y+6,glove);
      draw(x,y,shield);
      if (fx) {
        for (let j=2;j<15;j++) {
          const v=fy-Math.round(j/2);
          dot(fx+j,v,'l'); dot(fx+j,v+1,'j');
        }
        draw(fx,fy-2,['..AAT','.ATuA','ATuDA','.AAA']);
        draw(fx+11,fy-9,['.RVV','RVV.','..VR','...R']);
      }
      if (i>=4 && i<=8) {
        const t=i-4;
        if (t<2) {
          draw(x+8,y+4,['..Z..','..w..','ZwwwZ','..w..','..Z..']);
          if (t===1) draw(x+6,y+2,['Z.....Z','.w...w.','..www..','ZwwwwwZ','..www..','.w...w.','Z.....Z']);
        }
        for (let j=0;j<9;j++) {
          const a=-1.9+j*0.47;
          const d=2+t*(j%2?3:2);
          const u=38+Math.round(d*Math.cos(a)), v=18+Math.round(d*Math.sin(a))+Math.max(0,t-2);
          if(t===2 && j%3===0) spark(u,v,'Z');
          else dot(u,v,t<2?'w':t<4?'Q':'O');
        }
        if(t>=2) draw(39+3*(t-2),12-2*(t-2),['Al.','Al.','.Al','.Al']);
      }
    }
    return {ms,rows:grid.map(row=>(monster?row.reverse():row).join(''))};
  });
  const used = new Set(frames.flatMap(f=>f.rows).join(''));
  for (const key of Object.keys(palette)) if (!used.has(key)) delete palette[key];
  return {name:kind+'-'+action,palette,frames};
}
