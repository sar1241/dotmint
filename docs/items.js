// Each pose is plotted on its own 32px grid. a–d are the recolorable material.
function drawItem(kind, action = "idle", count = 12) {
  const gold = "ae502d f68a29 ffd54a fff696";
  const ruby = "a52348 e53445 ff694b ffb683";
  const ocean = "304388 277ecc 43c7ef a0fff7";
  const green = "175b56 229967 64ca62 c2ef7b";
  const steel = "4a529a 748de0 9adffe e6ffff";
  const hues = {
    heart:ruby, star:gold, coin:gold, gem:ocean, chest:"703047 ab4b30 da743a f6a557",
    sword:steel, shield:ocean, key:gold, mushroom:ruby, flower:"ae3163 f45583 ff95ab ffdfbd",
    tree:green, apple:ruby, cake:"a64066 f56a90 ff99ac ffd6bc", rocket:ruby,
    ufo:"4d38a2 8852d5 be8af5 e6c7ff", car:ruby, fish:"ae3e42 ec6234 ffa73b ffdc73",
    butterfly:"6634a9 a04be7 e583fd ffcaff", bird:ocean, bat:"3e2c60 62448e 9463b4 c59cea",
    cloud:"697eba 9ab2e9 dbebff fffdff", moon:gold, sun:gold
  };
  const [a,b,c,d] = hues[kind].split(" ").map(hex => "#" + hex);
  const palette = {a,b,c,d,k:"#251b3c",w:"#fff9e5",g:"#ffab32",y:"#ffe776",
    r:"#e14252",p:"#ff9191",s:"#5574ab",t:"#84ebff",v:"#3e9b67",
    h:"#98dc64",n:"#854332",e:"#dc8f59"};
  const {round,abs,min,max,sin,cos,PI} = Math;
  const grounded = ["chest","tree","mushroom","flower","car","cake"].includes(kind);
  const ms = {idle:110,walk:90,run:60,jump:80,float:120}[action] || 110;
  const frames = Array.from({length:count}, (_, i) => {
    const angle = i*2*PI/count, wave = sin(angle), turn = cos(angle);
    const sway = round(wave), flap = round(4*wave);
    const moving = action === "run" || action === "walk";
    const lift = action === "jump" ? round(4*max(0,1-((i/count-.5)/.36)**2))
      : action === "float" ? round(2*wave+2)
      : moving ? round((action === "run"?3:2)*wave*wave)
      : grounded ? 0 : sway;
    const cx = moving ? 16+round(turn) : 16, cy = 17-lift;
    const grid = Array.from({length:32},()=>Array(32).fill("."));
    function dot(x,y,color) {
      x += cx; y += cy;
      if (x>=0 && x<32 && y>=0 && y<32) grid[y][x] = color;
    }
    function line(x,y,u,v,color) {
      const size = max(1,abs(x-u),abs(y-v));
      for (let j=0;j<=size;j++) dot(x+round((u-x)*j/size),y+round((v-y)*j/size),color);
    }
    function box(x,y,u,v,color) {
      for (let j=y;j<=v;j++) line(x,j,u,j,color);
    }
    function oval(x,y,rx,ry,color) {
      for (let j=-ry;j<=ry;j++) {
        const dx = Math.floor((rx+.3)*Math.sqrt(1-(j/(ry+.3))**2));
        line(x-dx,y+j,x+dx,y+j,color);
      }
    }
    // Intersect horizontal scanlines with pairs of polygon edges.
    function poly(color,...points) {
      const ys = points.filter((_,i)=>i%2);
      for (let row=min(...ys);row<=max(...ys);row++) {
        const xs = [];
        for (let j=0;j<points.length;j+=2) {
          const [x,y] = points.slice(j,j+2), next = (j+2)%points.length;
          const X = points[next], Y = points[next+1];
          if ((y>row)!==(Y>row)) xs.push(round(x+(row-y)*(X-x)/(Y-y)));
          if (y===row) line(x,y,X,Y,color);
        }
        xs.sort((a,b)=>a-b);
        for (let j=0;j<xs.length;j+=2) line(xs[j],row,xs[j+1],row,color);
      }
    }
    function glint(x,y,phase=wave) {
      const size = round(1+phase);
      line(x-size,y,x+size,y,"y"); line(x,y-size,x,y+size,"y"); dot(x,y,"w");
    }
    function face(x,y) {
      for (const dx of [-3,3]) {
        line(x+dx,y,x+dx,y+(i===Math.floor(count*.75)?0:1),"k");
        dot(x+dx,y+2,"p");
      }
      dot(x-1,y+1,"k"); dot(x,y+2,"k"); dot(x+1,y+1,"k");
    }
    switch (kind) {
      case "heart": {
        const size = 9+round(sin(angle+.5));
        for (const sign of [-1,1]) {
          oval(sign*4,-3,size-4,size-4,"a");
          oval(sign*4,-4,size-5,size-5,"b");
        }
        poly("a",-size+1,0,0,size,size-1,0);
        poly("b",-size+1,-2,0,size-3,size-2,-2);
        oval(-4,-5,3,2,"c"); line(-6,-5,-5,-6,"w"); dot(-4,-6,"w");
        line(-6,0,-1,5,"c"); glint(9,-8);
        break;
      }
      case "star": {
        const j = round(2*wave);
        poly("a",j,-10,3,-3,11,-3,6,2,7,9,0,6,-7,9,-6,2,-11,-3,-3,-3);
        poly("c",j,-10,3,-3,11,-3,5,1,6,7,0,4,-7,8,-5,1,-11,-3,-3,-3);
        poly("d",j,-10,-1,-2,-10,-3,-3,-3); line(-6,-2,-4,-2,"w");
        face(0,-1); glint(9,-8,-wave);
        break;
      }
      case "coin": {
        const w = round(8*abs(turn));
        oval(0,0,w+1,10,"a"); oval(0,-1,w,9,"c");
        if (w>2) {
          oval(0,-1,w-2,7,"a"); oval(0,0,w-2,6,"b");
          const j = max(1,w-5);
          poly("d",0,-5,j,-1,0,4,-j,-1); line(0,-3,0,1,"y");
        }
        line(-w,-2,-w,1,"d"); glint(-round(w*.6),-8);
        break;
      }
      case "gem":
        poly("a",-11,-3,-6,-8,6,-8,11,-3,0,10);
        poly("c",-11,-3,-6,-8,6,-8,11,-3);
        poly("b",-11,-3,-5,-3,0,10); poly("c",-5,-3,5,-3,0,10);
        poly("d",-5,-3,0,-8,5,-3); poly("b",0,-8,6,-8,5,-3);
        line(-11,-3,10,-3,"d"); line(-4,-2,0,7,"d");
        glint(round(6*turn),-5); break;
      case "chest": {
        const open = round(4*(1-turn)), y = -2-open;
        box(-10,y+2,10,8,"a"); box(-8,y+1,8,-1,"k");
        box(-9,y,9,y+2,"c"); box(-8,y-1,8,y,"d");
        box(-10,y+3,10,y+4,"b"); line(-10,y+4,10,y+4,"k");
        for (const x of [-8,7]) box(x,y,x+1,y+3,"g");
        if (open>2) {
          for (let x=-7;x<=7;x+=3) oval(x,1-abs(x%4),2,1,"y");
          glint(3,y+4);
        }
        box(-10,2,10,8,"b"); box(-10,2,10,3,"c"); line(-10,6,10,6,"a");
        box(-10,8,10,9,"a");
        for (const x of [-9,7]) {box(x,2,x+2,8,"g");line(x,2,x,7,"y");}
        box(-2,1,2,5,"g"); line(-2,1,2,1,"y"); line(0,2,0,4,"k");
        break;
      }
      case "sword":
        poly("a",-7,2,5,-10,10,-11,9,-6,-3,6);
        poly("c",-7,2,5,-10,10,-11,-5,4);
        line(-4,3,9,-10,"d"); line(-6,4,-11,9,"n");
        line(-5,4,-10,9,"e"); line(-5,5,-10,10,"n");
        oval(-10,9,2,2,"g"); dot(-10,8,"y");
        for(let j=-1;j<=1;j++)line(-10,0+j,-1,9+j,j===-1?"y":"g");
        oval(-5,4,2,2,"g"); oval(-5,4,1,1,"r");
        glint(3+flap,-4-flap); break;
      case "shield":
        poly("g",-9,-7,0,-10,9,-7,8,4,0,11,-8,4);
        poly("y",-9,-7,0,-10,9,-7,0,-8,-8,-5,-8,4);
        poly("a",-7,-5,0,-8,7,-5,6,3,0,8,-6,3);
        poly("b",-7,-5,0,-8,0,7,-6,3);
        poly("c",-6,-5,-1,-7,-6,2);
        poly("y",0,-6,1,-2,5,-1,1,0,0,5,-1,0,-5,-1,-1,-2);
        glint(-6,-7); break;
      case "key":
        poly("b",-10,6,3,-7,6,-4,-7,9);
        line(-10,6,3,-7,"d"); line(-8,7,3,-4,"c");
        for(const j of [0,4]) {
          line(-7+j,8-j,-4+j,11-j,"a");
          line(-6+j,7-j,-3+j,10-j,"c");
        }
        oval(5,-5,6,6,"a"); oval(5,-6,6,5,"c"); oval(5,-6,3,3,"a");
        oval(5,-5,3,3,"."); glint(2,-9); break;
      case "mushroom":
        oval(0,5,6,5,"e"); oval(-1,5,5,4,"w"); face(0,5);
        oval(0,-2,10,5+sway,"a"); oval(0,-4,9,5+sway,"b");
        oval(-4,-5-sway,3,2,"c"); oval(-5,-5-sway,2,2,"w");
        oval(4,-6-sway,2,2,"w"); oval(0,-2,2,1,"w"); break;
      case "flower": {
        const x = round(2*wave);
        line(0,10,x,-2,"v"); line(1,10,x+1,-2,"v");
        poly("h",0,8,-5,7,-7,3,-3,4); poly("v",0,8,4,3,7,3,5,7);
        for(let j=0;j<6;j++) {
          const a = j*PI/3+wave*.2;
          const X=x+round(5*cos(a)),Y=-3+round(5*sin(a));
          oval(X,Y,3,3,"a"); oval(X,Y-1,3,2,"c"); dot(X-1,Y-1,"d");
        }
        oval(x,-3,4,4,"g"); oval(x,-4,3,3,"y"); face(x,-4); break;
      }
      case "tree":
        poly("n",-5,10,-3,7,-3,0,3,0,3,7,5,10); box(-2,1,-1,8,"e");
        oval(0,-1,10,6,"a"); oval(-4,-2,6,5,"b"); oval(4,-2,6,5,"b");
        oval(sway,-5,7,6,"b"); oval(-2+sway,-7,4,3,"c"); oval(-6,-3,3,2,"c");
        line(0,6,2,4,"n"); line(-3,9,-4,10,"e");
        for(const x of [-6,0,5]) {
          const y=x===0?0:-3;
          oval(x+sway,y,1,1,"r"); dot(x+sway,y-1,"y");
          line(x+sway+1,y-2,x+sway+2,y-3,"h");
        }
        line(-4+sway,-8,-2+sway,-8,"d"); break;
      case "apple":
        line(0,-4,1+sway,-10,"n"); poly("v",1,-7,4+sway,-11,8+sway,-11,6+sway,-8);
        line(2,-8,6+sway,-10,"h");
        for(const x of [-3,3]) {
          oval(x,1,6,8,"a"); oval(x-1,0,5,7,"b");
        }
        box(-3,-3,0,5,"b"); oval(-5,-2,2,3,"c");
        line(-6,-2,-5,-4,"w"); dot(-4,-4,"w"); break;
      case "cake":
        box(-10,-1,10,8,"b"); oval(0,8,10,2,"a"); box(-9,1,9,7,"e");
        box(-9,4,9,5,"w"); oval(0,0,10,3,"c"); oval(0,-1,10,2,"w");
        for(const x of [-8,-4,0,4,8]) oval(x,1,1,2,"d");
        box(-1,-6,1,-1,"r"); dot(0,-5,"w"); dot(0,-3,"w");
        poly("g",-1,-7,sway,-11,1,-7); oval(0,-8,1,1,"g"); dot(0,-8,"y"); break;
      case "rocket":
        poly("g",-12+round(turn),9,-6,3,-3,6,-9,11+sway);
        line(-9,8,-4,4,"y");
        poly("a",-10,1,-9,-2,0,-5,5,0,2,9,-2,11,-2,5,-5,1);
        poly("s",-7,2,-3,-5,4,-10,10,-10,10,-4,5,3,-2,7);
        poly("w",-7,2,-3,-5,4,-10,10,-10,5,-2,-3,5);
        poly("b",4,-10,10,-10,10,-4); line(5,-9,9,-9,"c");
        oval(2,-2,3,3,"k"); oval(2,-2,2,2,"t"); dot(1,-3,"w");
        poly("b",-8,6,-4,1,-1,0,-2,3); dot(1,-3,"w"); break;
      case "ufo":
        oval(0,-2,7,6,"s"); oval(-1,-3,6,5,"t"); oval(-4,-5,1,1,"w");
        oval(0,3,9,4,"a"); oval(0,1,12,4,"b"); oval(0,0,12,2,"c");
        line(-8,-1,-2,-1,"d");
        for(let x=-8;x<=8;x+=4) oval(x,2,1,1,x===flap*2?"y":"t");
        for(const x of [-4,0,4]) line(x,6,x,8+round(sin(angle+x)),"y"); break;
      case "car":
        poly("b",-11,1,-5,-6,3,-6,9,0,12,1,12,6,-12,6);
        poly("t",-9,0,-4,-5,2,-5,7,0); line(-2,-5,-2,0,"a");
        line(-6,-1,-3,-4,"w"); line(-10,1,10,1,"c"); box(-12,5,12,6,"a");
        box(10,2,12,3,"y"); box(-12,2,-11,3,"r");
        for(const x of [-7,7]) {
          oval(x,6,3,3,"k"); oval(x,6,2,2,"s");
          line(x,6,x+round(2*turn),6+round(2*wave),"w");
        }
        break;
      case "fish":
        poly("a",-12,-5+flap,-5,0,-12,5+flap);
        poly("b",-12,-4+flap,-6,0,-11,3+flap);
        poly("a",-5,-3,-4,-9,3,-6,6,-2);
        oval(1,0,9,6,"a"); oval(1,-1,9,5,"b"); oval(3,2,6,2,"d");
        oval(-2,-3,4,2,"c"); poly("a",-5,0,0,0,-3,4+sway);
        oval(6,-1,2,2,"k"); dot(6,-2,"w"); dot(9,1,"k");
        line(-3,-4,-2,-4,"d"); dot(-4,-3,"d"); break;
      case "butterfly":
        for(const s of [-1,1]) {
          const width=round(8+4*turn), x=n=>s*round(width*n);
          oval(x(.48),5,round(width*.39),4,"a");
          oval(x(.48),5,round(width*.3),3,"c");
          oval(x(.57),6,1,1,"b"); dot(x(.57),6,"y");
          poly("a",0,-2,x(.78),-10,x(1),-9,x(1),-3,x(.68),2,0,4);
          poly("b",0,-1,x(.73),-8,x(.88),-6,x(.77),-1,x(.63),1,0,2);
          poly("c",0,1,x(.65),-7,x(.69),-3,x(.41),-1);
          dot(x(.85),-8,"w"); dot(x(.92),-5,"d"); dot(x(.72),0,"y");
          line(0,-4,3*s,-8,"k"); dot(3*s,-8,"d");
        }
        oval(0,1,1,6,"k"); oval(0,-4,2,2,"k");
        line(0,0,0,3,"a"); dot(0,-5,"d"); break;
      case "bird":
        poly("a",-4,0,-12,-4+sway,-10,3);
        oval(0,1,8,6,"a"); oval(0,0,8,5,"b"); oval(3,2,5,4,"w");
        oval(5,-3,5,5,"c"); poly("g",9,-4,12,-2,9,-1);
        oval(7,-4,1,1,"k"); dot(7,-5,"w");
        poly("a",0,2,-10,-2+flap*2,-6,3+flap,0,4);
        poly("c",0,1,-10,-2+flap*2,-5,2+flap,0,2);
        break;
      case "bat":
        for(const s of [-1,1]) {
          const top=-5+flap;
          poly("a",s*2,-2,s*8,top-2,s*12,top,s*11,top+6,s*9,top+5,s*7,top+8,s*5,top+7,s*3,5);
          line(s*3,-1,s*8,top-1,"c"); line(s*8,top,s*7,top+6,"b");
          poly("b",s*5,-8,s,-4,s*4,0);
        }
        oval(0,1,5,6,"b"); oval(0,-1,5,4,"c"); face(0,-2);
        dot(-1,1,"w"); dot(1,1,"w"); break;
      case "cloud":
        for(const [x,y,r] of [[-7,1,5],[5,0,6],[0,-3,6],[0,2,5]]) {
          oval(x,y,r,r,"a"); oval(x,y-1,r,r-1,"c");
        }
        oval(-2,-5,3,2,"d"); face(0,-1); break;
      case "moon":
        oval(0,0,10,10,"a"); oval(0,-1,10,9,"c");
        oval(-4,-4,4,4,"d"); oval(4,-4,9,9,".");
        glint(6,-5); glint(9,1,-wave); break;
      case "sun":
        for(let j=0;j<8;j++) {
          const a=j*PI/4+angle;
          line(round(9*cos(a)),round(9*sin(a)),round(11*cos(a)),round(11*sin(a)),"b");
        }
        oval(0,0,7,7,"b"); oval(0,-1,7,6,"c"); oval(-3,-4,2,1,"d");
        face(0,-1); break;
    }
    const rows = grid.map((row,y)=>row.map((pixel,x)=>{
      if(pixel!==".") return pixel;
      return [row[x-1],row[x+1],grid[y-1]?.[x],grid[y+1]?.[x]]
        .some(value=>value && value!==".") ? "k" : ".";
    }).join(""));
    return {ms,rows};
  });
  return {name:kind+"-"+action,palette,frames};
}
