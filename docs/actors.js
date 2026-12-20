// Each moving part is plotted on the native grid. Layer order keeps the
// nearer arm and leg in front as the feet pass one another.
function drawActor(kind, action = "idle", count = 12) {
  const coats = {
    rabbit: "b38caa f1d4d4 fff4e4 fffdf7",
    cat: "ad5d43 f59e43 ffd17b fff2bf",
    dog: "94503d d98a50 f9c277 ffe6b1",
    fox: "a84433 f4692c ff9d3e ffd067",
    bear: "783c3a b46741 dc9059 ffd48c",
    penguin: "2b3052 344e75 497099 72adc4",
    dragon: "156978 26b39a 68df9c c1ffa7",
    ghost: "8477b9 bbaef2 dee4ff f7ffff",
    slime: "2556ad 248fdb 47dcec bcffff"
  };
  const [a,b,c,d] = coats[kind].split(" ").map(color => "#" + color);
  const palette = {k:"#2b1d35", a,b,c,d, w:"#fff6dd", p:"#ff8b8e",
    r:"#bb2848", s:"#ff4b43", g:"#ffaf35", y:"#ffed89"};
  const run = action === "run", walk = run || action === "walk";
  const wave = action === "wave", jump = action === "jump", float = action === "float";
  const ghost = kind === "ghost", slime = kind === "slime", penguin = kind === "penguin";
  const {round, sin, cos, abs, max, min} = Math;
  const ms = {idle:150,walk:90,run:60,jump:80,float:130,wave:100}[action];
  const frames = Array.from({length:count}, (_, i) => {
    const grid = Array.from({length:32}, () => Array(32).fill("."));
    function dot(x,y,color) {
      if (x >= 0 && x < 32 && y >= 0 && y < 32) grid[y][x] = color;
    }
    function plot(x,y,...rows) {
      rows.forEach((row,j) => {
        for (let n=0; n<row.length; n++) if (row[n] !== ".") dot(x+n,y+j,row[n]);
      });
    }
    function oval(x,y,rx,ry,color) {
      for (let j=-ry; j<=ry; j++) {
        const span = Math.floor((rx+.35)*Math.sqrt(1-(j/(ry+.35))**2));
        for (let n=-span; n<=span; n++) dot(x+n,y+j,color);
      }
    }
    function stroke(x,y,u,v,r,color) {
      const n = max(abs(u-x),abs(v-y),1);
      for (let j=0; j<=n; j++) {
        oval(x+round((u-x)*j/n), y+round((v-y)*j/n),r,r,color);
      }
    }
    const phase = 2*Math.PI*i/count + (count===2 ? Math.PI/4 : 0);
    // Linear support phase; the lifted foot swings back on a curved arc.
    const stride = 1 - 4*Math.min(i/count,1-i/count), swing = sin(phase);
    const flight = jump ? max(0, 1-((i/count-.5)/.35)**2) : 0;
    const lift = jump ? round(5*flight)-(flight===0 ? 1 : 0)
      : float ? round(3+2*swing) : walk ? round(run ? 2*stride**2 : swing**2) : round(.8*swing);
    const blink = count > 3 && i === Math.floor(count*.75);
    const tip = round(1.6*sin(phase-.8));
    const x = run ? 18 : 16, y = 15-lift;
    const paw = wave ? round(2*cos(phase*(count>3?2:1))) : 0;
    function face(cx,cy) {
      for (const dx of [-4,4]) {
        if (blink) plot(cx+dx-1,cy,"kkk");
        else plot(cx+dx-1,cy-1,"kk","kk","kk");
        plot(cx+dx-2,cy+2,"ppp");
      }
      if (penguin) plot(cx-2,cy+1,".yyy.","ggggg",".ggg.");
      else if (kind==="dog") plot(cx-2,cy+1,".kkk.","..k..",".kpk.",".ppp.");
      else if (ghost) plot(cx-1,cy+1,"kkk","kpk",".p.");
      else if (kind==="rabbit" || slime) plot(cx-1,cy+2,"k.k",".k.");
      else plot(cx-2,cy+2,"k.k.k",".k.k.");
    }

    if (ghost || slime) {
      const ripple = round(1.5*sin(phase*(count>4?2:1)));
      const center = (ghost ? 16 : 20)-lift;
      const rx = 9 + (slime ? ripple : 0);
      const ry = ghost ? 9 : 7-ripple;
      oval(15,center,rx,ry,"a");
      oval(15,center-1,rx,ry-1,"b");
      oval(14,center-2,rx-1,ry-2,"c");
      if (ghost) {
        for (let n=-9; n<=9; n++) {
          const hem = 8+round(1.5*sin(phase+n*.9));
          for (let j=0; j<=hem; j++) dot(15+n,center+j,j>=hem-1?"a":n>6||j>3?"b":"c");
        }
        stroke(8,center+2,5,center+2+tip,2,"c");
        if (!wave) stroke(23,center+2,26,center+2-tip,2,"b");
      } else {
        oval(15,center+ry-1,rx,1,"a");
        oval(15,center+ry-2,rx-1,1,"b");
        plot(20,center+ry-3,"dd",".d");
      }
      if (wave) stroke(22,center+2,26+paw,center-3+paw,2,"c");
      plot(10,center-ry+2,".ddd","ddd.","dd..");
      dot(16,center-ry+2,"d");
      face(17,center-1);
    } else {
      // Tail and back wings.
      if (kind==="cat" || kind==="dog") {
        stroke(12,y+9,6,y+9+tip,1,"b");
        stroke(6,y+9+tip,4,y+5+tip,1,"c");
        oval(4,y+4+tip,1,1,"w");
      } else if (kind==="fox") {
        stroke(11,y+9,6,y+7+tip,3,"a");
        stroke(10,y+8,5,y+5+tip,2,"b");
        plot(2,y+2+tip,"w....","www..","wwww.","wwwcc",".wccc");
      } else if (kind==="rabbit" || kind==="bear") {
        oval(9,y+9,2,2,"a");
        oval(8,y+8,2,2,"d");
      } else if (kind==="dragon") {
        stroke(11,y+10,5,y+10+tip,1,"b");
        plot(2,y+7+tip,".g..","gyg.",".gbb","..bb");
        plot(4,y+1+tip,"b........","bcbb.....","byggbb...","byyyggbb.","bgygyggbb","b.bgbgygb","....b.bgb",".......bb");
      }

      function foot(side) {
        const offset = walk ? round(side*stride*(run?7:5)) : round(side*flight*2);
        const heel = walk ? round(max(0, -side*swing)*(run?4:2)) : 0;
        const fy = (walk ? 27-(run?lift:0) : float || flight ? y+12 : 27) - heel;
        const fx = 15+side*(walk?1:3)+offset;
        stroke(15+side*2,y+8,fx,fy-1,1,side===1?"a":"b");
        oval(fx+1,fy,2,1,penguin?"g":side===1?"b":"c");
        if (penguin) plot(fx,fy-1,"yy");
      }
      foot(1);
      const reach = walk ? round(stride*(run?5:3)) : 0;
      const spread = float || flight>0;
      const handHeight = y+(spread?4:8)-round(.6*abs(reach));
      stroke(19,y+6,22-reach,handHeight,2,"a");
      oval(15,y+7,6,5,"a");
      oval(15,y+7,5,4,"b");
      oval(17,y+8,3,3,"w");
      foot(-1);
      if (wave) {
        stroke(11,y+6,7,y+6,2,"b");
        stroke(7,y+6,5+paw,y+1+paw,2,"c");
        plot(4+paw,y+paw,".d.","dpd");
      } else {
        const hand = spread ? 7 : (walk?12:10)+reach;
        stroke(12,y+6,hand,handHeight,2,"a");
        stroke(12,y+5,hand,handHeight-1,1,"c");
        oval(hand,handHeight,1,1,"c");
      }
      // Knotted scarf.
      plot(x-8,y+4,".rrrrrrrrrrrrr","rssssssssssssr","rrrssssssrrryg",".rr.rrrrrr..g.");
      if (walk) plot(4,y+4+tip,"sssssr","..rsssssr","....rrrrr");

      const flick = round(sin(phase-.4));
      for (const side of [-1,1]) {
        const ex = x + side*5;
        if (kind==="rabbit") {
          const length = min(11+side*flick,y-3);
          const drag = run ? -6 : flight ? round(-4 - 3*swing) : side+flick;
          stroke(ex,y-4,ex+drag,y-length,2,"c");
          stroke(ex,y-5,ex+drag,y-length,1,"p");
        } else if (kind==="bear") {
          oval(ex+side,max(5,y-5+side*flick),3,3,"b");
          oval(ex+side,max(5,y-5+side*flick),1,1,"p");
        } else if (kind==="fox" || kind==="cat") {
          const h = min(y-2,(kind==="fox"?10:9)+side*flick);
          for (let j=0;j<7;j++) {
            const center = ex+side*(2-Math.floor(j/3));
            const half = Math.floor((j+1)/2);
            for (let n=-half; n<=half;n++)
              dot(center+n,y-h+j,kind==="fox"&&j<2?"k":j>1&&abs(n)<half?"p":"b");
          }
        } else if (kind==="dragon") {
          plot(ex-2,max(2,y-9),".y...",".yg..",".yyg.","..ggg","..bb.");
        }
      }
      oval(x,y,8,6,"a");
      oval(x,y-1,8,5,"b");
      oval(x-1,y-2,7,4,"c");
      plot(x-4,y-5,"ddd","d..");
      if (kind==="cat") plot(x-1,y-6,"a.aa.a","a.aa.a","..aa..");
      if (kind==="dog") {
        oval(x-3,y-1,3,4,"b");
        stroke(x-7,y-4,x-9,y+flick,2,"a");
        stroke(x+6,y-4,x+8,y-1-flick,2,"a");
      }
      if (penguin) {
        oval(x-2,y,4,4,"w");
        oval(x+4,y,3,4,"w");
      }
      if (kind==="fox") {
        plot(x-8,y+1,"wwww...........ww","wwwwwwwwwwwwwwwww",".wwwwwwwwwwwwwww.");
      }
      oval(x+2,y+3,4,2,kind==="dragon"?"y":"w");
      face(x+2,y);
    }

    // One-pixel silhouette, without seams between articulated parts.
    const rows = grid.map((line,j) => line.map((color,n) => {
      if (color !== ".") return color;
      const adjacent = [line[n-1],line[n+1],grid[j-1]?.[n],grid[j+1]?.[n]];
      return adjacent.some(value => value && value !== ".") ? "k" : ".";
    }).join(""));
    return {ms, rows};
  });
  return {name:kind+"-"+action, palette, frames};
}
