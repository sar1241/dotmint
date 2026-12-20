// Shape stamps use local, native-pixel coordinates. A dot leaves the previous layer visible.
const rigBody = (() => {
  const plumes = [
    [2, 1, ["....kkkkkkk", "..kkyyeeyook", ".kyoorroorrk", ".korkkmkyyk", "krmk..kkyok", "kmk...", "kk"]],
    [2, 1, [".....kkkkkk", "...kkyyeeyok", "..kyoorroork", ".korrkmkyyk", ".krmk..kyok", ".kmk", ".kk"]],
    [3, 1, [".....kkkkk", "...kkyeeyok", "..kyoororrk", ".korkmkyyk", ".krmk.kyok", ".kmk", ".kmk", "..k"]],
    [0, 1, ["...kkkkkkkkkk", ".kkyyeeeeyyoork", "kyooorrrroorrk", "krmmkkkkmkkyyk", "kk........kyok"]],
    [-2, 1, [".kkkkkkkkkkkkkk", "koyyoooyyeeeeyyok", ".krrrrooorrroorrk", "..kkkkkkkmmkkkyyk", ".........kk..kyok"]],
    [1, 1, [".....kkkkkkk", "...kkyyeeyyok", "..kyyorrroork", ".kyormmmkyyk", ".kormk..kyok", "kormk....kk", "krmk", "kmk", "kk"]],
    [-2, -1, ["...kkk", "kkkyyykkk", "koyoooooykkkkkk", "..krrmmooyyyeeyk", "...kkkmmrrooorrk", "......kkkkkkkyyk", "............kyok"]],
    [-3, -3, ["..kk", "..kykk", "...kyykkkk", "...kroyyoykk", "....krrooyyykkkk", ".....kkmrooyyeyok", ".......kkkkrryyk", ".............kyk", ".............kok"]],
    [1, -2, ["...kkk", "..kyoykk", "..krrroykk", "...kkmoryyykk", ".....kkryyyeyk", ".......kmoorrk", "........kkyyk", ".........kyk"]],
    [3, 1, ["....kkkkkkk", "..kkyyeeyook", ".kyoorroorrk", "kyorkkmkyyk", "krmk..kkyok", "kmk", "kk"]],
  ];
  const capes = [
    [1, 12, ["........kkkkk", "....kkkkyyyyok", ".kkkyyyyyrook", "kyyyyyoorrmk", "kyorrmmmkkk", ".krmmkkk", "..kkk"]],
    [1, 12, ["........kkkkk", "......kkyyyyok", "...kkkyyyyyok", ".kkyyyoorrmk", "kyooorrmmmkk", "krrmmmkkkk", ".kkkkk"]],
    [2, 12, [".......kkkkk", "......kyyyyok", "....kkyyyyok", "...kyyoorrmk", "..kyyorrmmk", ".kyorrmmkk", "korrmmkk", "kmkkk", "kk"]],
    [-2, 11, [".......kkkkkkk", "...kkkkyyyeeyykkk", ".kkyyyyyyoooyyyrk", "kyyyyoooorrrormk", "kyorrmmmkkkkkkk", ".krmkkkk", "..kk"]],
    [-5, 10, ["....kkkkkkk", "..kkyyyyeeykkkkk", "kkyyyoooooyyeeyykkk", "krrrmmrrrrrooyyyook", ".kkk..kkkkmrooorrrk", ".......kkkrrmmmmmkk", "....kkkmmmmmkkk", "...kkkkkkkkk"]],
    [-4, 9, ["kkk..kkkkk", ".kykkyyeeykkk", "..kyyyyyoyyeykkk", "...kroooorrooyoykkk", "...kmrrrrrrmmroorok", "..kmkkmmkkkkkrrrmk", ".kkk..kkk..kkmmmk", "............kkkk"]],
    [0, 12, [".........kkkkk", "........kyyyyok", ".......kyyeeyk", ".....kkyoyyrrk", "....kyyoorrmk", "...kyoorrrmk", "..kyyorrmmk", ".koyorrmkk", "koorrmmk", "krrmmkk", "kmkkk", "kk"]],
    [-5, 7, ["kkk", "kyykk", "kroyykkkkk", ".krooyyyeeykkkk", "..krrrooooyyeeyykkk", "...kkmmrrroooooyyrok", "..kkmmkkkmmrrrooork", "..kkk....kkkmmrrmk", "............kkkkk"]],
    [-4, 5, [".kk", "..kyk", "..kyykk", "..kroyykk", "...kroyyokkk", "....krooyyeyykk", "...kmrrrooyyeeeykk", "..kmmkkmmrrooyyyook", "..kk...kkrrmmrroork", "........kmmkkmmmrk", "........kk...kkkk"]],
    [-1, 13, ["........kkkkkk", ".......kyyyeeyk", ".....kkyoooyyyk", "...kkryyyyoork", "..kyyyorrmmmk", ".kyoorrmmkkk", "korrmmkkk", "kmmkkk", ".kk"]],
    [2, 12, ["......kkkkkk", ".....kyyyeyyk", "....kyooyyyok", "...kyyoryyrk", "...kyorryrmk", "..korrmrrmk", "..krrkmmmk", "...kk.kkk"]],
  ];

  // Short mantles stay pinned to the collar, with a separate hem for each direction.
  const shortCapes = [
    [4,12,[".....kkkkk","..kkkyyyyok",".kyyyoorrk","kyoorrmmk","krrmmkkk",".kkk"]],
    [4,12,[".....kkkkk","....kyyyyok","..kkyyorrk",".kyyorrmk","korrmmkk","kmkkk","kk"]],
    [5,12,["....kkkkk","....kyyyok","...kyyork","..kyyork",".kyormk","kyormk","krmkk","kkk"]],
    [2,11,["....kkkkkkkk",".kkkyyyeeyyok","kyyyoooyyyrk","korrmrroork",".kkk.kkkkk"]],
    [1,10,["..kkkkkkkkk","kkyyeeeyyyokk","krooooyyyyoork",".kmmrrrooorok","..kk..kmmrkk",".......kkk"]],
    [2,9,["kkk..kkk",".kykkyyykk","..kyoyooyykk",".kmrmmrooyrok",".kkk..kmrrorok",".......kkkkkk"]],
    [4,12,[".....kkkkk","....kyyyyok","...kyyyork","..kyyorrk",".kyyormk",".korrmk","krmmkk","kmkk","kk"]],
    [2,9,["kkk","kyykkk","koyyyykkkk",".kmrooyyyykk","..kkkkrooyyok","......kmmrrk",".......kkkk"]],
    [3,8,[".kk",".kykk","..kyykk","..kroyykk",".kmrrooyykk",".kk.kkmroyyk","......kmrrrk",".......kkkk"]],
    [3,13,[".....kkkkkk","..kkkyyeyeyk",".kyyyoooyrk","kyyorrmmkk","krrmmkkk",".kkk"]],
    [5,12,["....kkkkk","...kyyyeyk","..kyyyoyk",".kyorrmk","korrmmk","kmkkkk","kk"]]
  ];

  // Eyes share a common line, so exchanging a head preserves the aim.
  const faces = {
    knight: [7,2,[
      ".....kkkkkk....",
      "...kkcddddckk..",
      "..kbcwwddcccck.",
      ".kbcwwddcccccck",
      ".kbcdddccbbbaak",
      "kabccbbbaakkkkk",
      "kabcknnnntwgtnk",
      "kabcknnnntggtnk",
      ".keobabcccddcck",
      ".kavvvabckbkbak",
      "..kkavvbbkakak.",
      "....kkkkkkkkk.."
    ]],
    skeleton: [8,0,[
      ".....kkkkkk...",
      "...kkWWWWWWkk.",
      "..kSWWwwWWWSWk",
      ".kSWWwWWWWWSBk",
      "kSSWWWWWWWSWWk",
      "kSSWWWWWWWWWWk",
      "kBSSWWkkkkWWkk",
      "kBSSWknnnnWSnk",
      ".kBSWknngnWtgk",
      "..kBSWkkkWkkSk",
      "...kkBSSWWWWk.",
      ".....kWkWkWSk.",
      ".....kkkkkkk.."
    ]],
    ranger: [5,1,[
      ".......kkkkkkk....",
      ".....kkddcccbakk..",
      "....kdcccbbbbbbak.",
      "...kccbbbccddcccak",
      "..kcbabckkkkkkkkk.",
      "..kbaakNHHJHHJHk..",
      "kkkakkNHJJJJJJJk..",
      "kKJJHNHJJJkkJkkk..",
      ".kKJHNHJJJwgJwgk..",
      "..kHHNHJHJtkJtkk..",
      "..kykaNHJJJJJHk...",
      ".kyokabNHHHHHk....",
      "..kkkabbkkkkk....."
    ]],
    oni: [3,0,[
      "......kkkkkkkkkk.......",
      ".....knnnaaaavvvkk.....",
      "....knvabbccbaaavvk....",
      "...knvbbbannnvvvavvk...",
      "..knvvvNNHHHHHNNvvvak..",
      "..knvNHHJJJJJJHHHNvvk..",
      "kkknNHHJJJJJJJJJHHNvk..",
      "kKJHNHJJNNJJJJJJJNNHk..",
      ".kKJJHJJknkkJJJkknkHk..",
      "..kHHHHJkngkJHNkgnkHk..",
      "..kykHHHHHHHHJJHHHNNk..",
      ".keokNNJWSNNkkNNWSNk...",
      "..kkkNNHJWJJJJJJWJHNk...",
      ".....kkkkkkkkkkkkkk...."
    ]],
    rogue: [5,3,[
      ".......kkkkkkkk..",
      "....kkkbbccbbaak.",
      "..kkbbbaaaaaaaak.",
      ".kcbbaaavvvaaaabk",
      "kbbayyyyooooorrrk",
      ".kavknnnnggngwgnk",
      ".kavknnnnttnttnnk",
      "..kavvaroooorrmk.",
      "...kvavvrrrmmmk..",
      "....kaavvaaakk...",
      ".....kkkkkkk....."
    ]]
  };

  // Individual grips can be layered over the weapon by the caller.
  const grips = {
    knight: [-2,-2,[".kkk.","kcdck","kabck",".kvak","..kk."]],
    skeleton: [-2,-2,[".kkk.","kWWBk","kBSSk",".kBBk","..kk."]],
    ranger: [-2,-2,[".kkk.","kKJJk","kHHNk",".kNk.","..k.."]],
    oni: [-3,-3,["..kkkk.",".kKJJJk","kKJHJJk","kJJHJHk","kHHHHNk",".kNNNk.","..kkk.."]],
    rogue: [-2,-2,[".kkk.","kabak","kvvvk",".krmk","..kk."]]
  };
  const jackets = {
    plate: [8,12,[
      "..kkkkkkkkk",
      ".kmyyeeeyyyk",
      "kmrooyyyork",
      ".kabbcccdck",
      ".kvabbbbak",
      ".kkmkyokmk",
      "..kvvvvvk",
      "...kkkkk."
    ]],
    scout: [8,12,[
      "..kkkkkkkkk",
      ".kmrooyyyok",
      ".karrooorak",
      "..kabbHHck",
      "..kabHHbak",
      "..kNNeyNNk",
      ".kabaNNbak",
      "..kkk..kk."
    ]],
    bone: [10,12,[
      ".kkkkkk.",
      "kmryyork",
      "kWWSWWWk",
      ".kvkSkvk",
      "kSSBSWSk",
      ".kkkSkk.",
      "..kBSBk.",
      "...kkk.."
    ]]
  };
  const pads = {
    plate: [-3,-2,[".kkkk.","kcdcck","kbbbak",".kvvk.","..kk.."]],
    scout: [-2,-2,[".kkk.","kccbk","kbbak",".kNkk"]],
    bone: [-2,-1,[".kk.","kWSk","kSBk",".kk."]]
  };
  const fists = {
    plate:[".kk.","kbbk","kavk",".kk."],
    scout:[".kk.","kHHk","kNNk",".kk."],
    bone:[".kk.","kSSk","kBBk",".kk."]
  };

  function stamp(pen,x,y,rows) {
    for(let j=0;j<rows.length;j++) {
      const row=rows[j];
      for(let h=0;h<row.length;h++) if(row[h]!==".") pen(x+h,y+j,row[h]);
    }
  }
  function glove(pose,config,pen) {
    const [x,y]=pose.hand.map(Math.round);
    const [u,v,rows]=grips[config.skin || "knight"];
    stamp(pen,x+u,y+v,rows);
  }
  function draw(pose,config,pen) {
    const {skin="knight",armor="plate",cape="long"} = config;
    const [hx,hy]=pose.head, [bx,by]=pose.hip;
    const [sx,sy,ex,ey]=pose.arm, [wx,wy]=pose.hand;
    const lean = pose.lean ? 1 : 0;
    const skeleton=skin==="skeleton", oni=skin==="oni", ranger=skin==="ranger", rogue=skin==="rogue";
    const thin = skeleton || (armor==="bone" && !oni);
    function plot(x,y,rows) { stamp(pen,Math.round(x),Math.round(y),rows); }
    function place(x,y,[dx,dy,rows]) {
      plot(x+dx,y+dy,rows);
    }

    // Union all segments before outlining. Internal elbow seams would flash
    // when two adjacent links cross. The upper contour gets a one-pixel shine.
    function limb(points,shade,light,limit=Infinity) {
      const cells = new Set();
      const radius = thin ? 0 : oni ? 2 : 1;
      const slender = ranger && armor==="scout";
      for (let j=1;j<points.length;j++) {
        const [x,y]=points[j-1], [a,b]=points[j];
        const n=Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b),1));
        for (let h=0;h<=n;h++) {
          const u=Math.round(x+(a-x)*h/n), v=Math.round(y+(b-y)*h/n);
          const pos=(v+128)*256+u+128;
          cells.add(pos);
          if (radius) {
            cells.add(pos-1); cells.add(pos+1);
            if (!slender) cells.add(pos-256);
            cells.add(pos+256);
            if (radius===2) {
              cells.add(pos-2); cells.add(pos+2);
              cells.add(pos-255); cells.add(pos+255);
              cells.add(pos-257); cells.add(pos+257);
            }
          }
        }
      }
      for (const pos of cells) {
        const x=(pos&255)-128, y=(pos>>8)-128;
        if(y>limit) continue;
        pen(x-1,y,"k"); pen(x+1,y,"k"); pen(x,y-1,"k");
        if(y<limit) pen(x,y+1,"k");
      }
      for (const pos of cells) {
        const x=(pos&255)-128, y=(pos>>8)-128;
        if (y<=limit) pen(x,y,cells.has(pos-256)?shade:light);
      }
    }

    // The sole is two pixels below the ankle. Knee outlines never extend
    // into the floor between the feet, even on the lowest crouch.
    function leg([kx,ky,x,y],front) {
      const light=thin ? (front?"W":"S") : front?"c":"a";
      const dark=thin ? "B" : front?"a":"v";
      const anchor=pose.bones ? 13+pose.bones.hips[front?1:0] : front ? 14 : 11;
      limb([[bx+anchor,by+17],[kx,ky],[x,y]],dark,light,y+1);
      if (oni) {
        if (front) plot(x-3,y-1,[".kNNNNk.",".kHHHJkk","kHJJWJWSk",".kkkkkkk."]);
        else plot(x-3,y-1,[".kNNNk.","kHHHHk.","kHJSSJk",".kkkkk."]);
        if (armor==="plate") plot(kx-2,Math.min(y-1,ky-1),[".kkk.","kcdbk",".kak."]);
      } else if (thin) {
        plot(x-2,y,front ? [".kSk..","kSSWWk",".kkkkk"] : [".kBk","kBSBk",".kkk"]);
      } else if (ranger) {
        plot(x-1,y-1,front ? ["kNk","kHNk","kNHJk","kkkkk"] : ["kNk","kNk","kNNk","kkkk"]);
      } else if (rogue) {
        plot(x-2,y-1,front ? [".kbbk",".kyok","kavvvkk","kkkkkkk"] : [".kak.",".krk.","kvvvk","kkkkk"]);
      } else if(armor==="scout") {
        plot(x-2,y-1,front ? [".kkk.","kHNNk","kNHHJk","kkkkkk"] : [".kkk.","kNNk.","kvNNk","kkkkk"]);
      } else if (front) {
        plot(x-2,y-1,[".kbbck",".kackkk","kabcddck",".kkkkkk"]);
      } else if (x<kx-3) {
        plot(x-3,y-1,[".kkavbkk","kabbvakk","kbbabkk","..kkkk"]);
      } else {
        plot(x-3,y,[".kavk..","kbaabk.",".kkkkk."]);
      }
    }

    if (cape!=="none") place(bx,by,(cape==="short"?shortCapes:capes)[pose.cape]);
    if (ranger) {
      // The arrowheads are stored down, leaving staggered fletching visible.
      plot(bx,7+by,["kk...kk..","koyk.koyk",".krok.krok","..kNk.kNk","..kNk..kN","...kNk.kN","..kkkkkkk","..kyyyook","...kHNNNk","...kHHNNk","....kHNNk",".....kkk"]);
    }
    const backArm=pose.bones ? [pose.farShoulder,pose.farElbow,pose.far] : [[15+bx,15+by],pose.far];
    limb(backArm,oni?"N":"v",thin?"B":oni?"H":"a");
    if(oni) plot(pose.far[0]-2,pose.far[1]-2,[".kkkk.","kJJHHk","kHHNNk","kNNNNk",".kkkk."]);
    else plot(pose.far[0]-1,pose.far[1]-1,fists[thin?"bone":armor]);
    leg(pose.rear,false);
    leg(pose.front,true);
    // Bridge the independent pelvis, chest and head at deep leans.
    if(pose.bones) {
      limb([[13+bx,17+by],[13+bx,13+by+pose.bones.chest],[14+hx,11+hy]],
        thin?"B":oni?"N":"v",thin?"S":oni?"H":"a");
    }
    if (rogue) {
      // A low, flared tunic and the hilt of the spare blade on the belt.
      plot(3+bx,13+by,[".kkk","kyoyk",".kvmkk","..kvoykk","...kkmk"]);
      plot(6+bx,15+by,["..kkkkkkkkk..",".kbaaavvvvak.","kbaakkababbak","kavk..kkvaavk","kkk.....kkkkk"]);
    }
    if (armor==="scout" && !skeleton && !oni) {
      plot(6+bx,14+by,["....kkkkkk","..kkccbbaak",".kccbaaabbk","kcbakk.kkk","kakk","kk"]);
    }
    if (skeleton && armor==="scout") plot(7+bx,13+by,[".kyyok","kcccak","kbbak","kavk","kkk"]);
    if(oni) {
      plot(5+bx,11+by,["..kkkkkkkkkkkkkkk.",".kNNHJJJJJJJJJHNNk","kNHJKJJJHJJJJKJJHk","kHHJJJHHHHHHJJJHNk",".kNHHHHNNNNHHHHNk.","..kNNNNHHHHNNNNk..","...kmmroyyyormk...","....kkkkyokkkk....",".......kkk........"]);
      if(armor==="plate") plot(5+bx,13+by,["kbbcckkkkkkkkck",".kkaabbccdbbak","..kkvaaaabakk","....kkkkkkk"]);
      if(armor==="bone") plot(7+bx,13+by,[".kSSkSkkSSk","..kBBSBBk","...kkSk"]);
    } else place(bx,by+(pose.bones?.chest||0),jackets[skeleton?"bone":armor]);

    const [x,y,rows]=faces[skin];
    for(let j=0;j<rows.length;j++) {
      const tilt=y+j<=6 ? lean : 0;
      plot(hx+x+tilt,hy+y+j,[rows[j]]);
    }
    // Expressions stay in face space as the chest, weapon and cloth turn.
    // Close the eyes for a beat on recoil, or narrow the visor on a catch.
    if(pose.bones) {
      const i=pose.frame;
      const flinch=config.motion==="hurt" && i>=1 && i<=3;
      const blink=config.motion==="idle" && i===(rogue?4:2);
      if(skeleton && (flinch || (config.motion==="special" && (i===9 || i===17)))) {
        plot(hx+13,hy+10,["kBSSWWWWk","kkknnnnkk",".kWkWkWk.","..kkkkk.."]);
      } else if(ranger && (blink || flinch)) {
        plot(hx+14,hy+9,["kkkkkk","JJJJJJ"]);
      } else if(rogue && (blink || flinch)) {
        plot(hx+13,hy+8,["nnnnnnn","ntttttn"]);
      } else if(oni) {
        if(blink || flinch) plot(hx+11,hy+9,["kkkJHNkkk"]);
        if(config.motion==="special" && i>=12 && i<=17) {
          plot(hx+11,hy+11,["WSknnnknWS","JknrrrnkJ","NkrrrrkkN",".kkkkkkk."]);
        }
      } else if(skin==="knight" && (flinch || (config.motion==="special" && i>=5 && i<=7))) {
        plot(hx+16,hy+8,["nnnnnk","tgwgtk"]);
      }
    }
    if (skin==="knight") {
      place(hx+lean,hy,plumes[pose.crest]);
    } else if (ranger) {
      // A long, pointed cap and a separate flight feather.
      const drift = pose.crest===5 ? 2 : pose.crest>=6 ? 0 : 1;
      plot(hx+lean,hy-2,["..........kkkkkkk",".....kkkkkdcccccbkk","..kkkddcccccbbbbbbbk","kkddcccbbbbaaaaaabbbk","kcccbbbbbbbbbbbbbbbbck",".kkbbbaaaabbbccdddddcck","...kkkaakkkkkkkkkkkkkkk","......kk"]);
      plot(hx+3+lean,hy-4+drift,[".kk..","koykk","kryyok",".krooyk","..kkroyk","....kkok","......kyk",".......kk"]);
      plot(hx+9,hy+3,[".kk.","keyk",".kk."]);
    } else if (oni) {
      // Two curved ivory horns rooted in the hair, outside the face outline.
      plot(hx+1+lean,hy-4,["kk......","kWk.....","kWWk....",".kWSkk..",".kWWSBkk","..kSWSSBk","...kSBBk","....kkk"]);
      plot(hx+18+lean,hy-4,[".......kk","......kWk",".....kWWk","...kkWSk.",".kkSWWBk.","kBSSWSk..",".kBBSk...","..kkk...."]);
    } else if (rogue) {
      // Long bandana tails flare apart as the head turns.
      const trail=pose.crest;
      if (trail>=6 && trail<9) plot(hx-2,hy-1,["kk......kk","krkk...kork","koyyk..krmk",".kroykk.komk","..kmmoykkork","....kkroormk","......kkrrmk",".......kkmmk"]);
      else if (trail===3 || trail===4) plot(hx-5,hy+3,[".kkk...kkkkk","kryykkkyyyork",".kkroooormmkk","...kkmmkkyork",".....kkk.kmmk",".......kkrrmk",".....kkrommk","....kmmkkk","...kkk"]);
      else plot(hx-2,hy+5,[".....kkkkkk","kkkkyyyyrmk","kryoorrmmkk",".kkmmkkkrk","...kk.krok",".....kromk","....krrkk","...kmmk","...kkk"]);
    }

    limb([[sx,sy],[ex,ey],[wx,wy]],thin?"S":oni?"H":armor==="scout"?"N":"a",
      thin?"W":oni?"J":armor==="scout"?"H":"c");
    if (oni && armor==="plate") {
      plot(sx-5,sy-4,[".kk..k.kk.",".kSk.kWSk.",".kkSkSSkk.","kbbcdccbbk","kaabbbbvak",".kvaaaavk.","..kkyokk..","....kk...."]);
    } else if (oni) {
      plot(sx-4,sy-3,["..kkkk..",".kJKKJk.","kHJJJJHk","kHHHHHHk",".kNNNNk.","..kkkk.."]);
      if(armor==="bone") plot(sx-3,sy-2,[".kkk.","kWSWk",".kkk."]);
    } else if (skeleton && armor!=="bone") {
      place(sx-1,sy,pads[armor]);
    } else place(sx,sy,pads[armor]);
    if (thin) {
      plot(ex-1,ey-1,[".S.","BSB",".S."]);
    } else {
      const u=Math.round((ex+wx)/2),v=Math.round((ey+wy)/2);
      if (Math.abs(wx-ex)>=Math.abs(wy-ey)) plot(u-1,v-2,[".kk",".ye",".oy",".ro",".kk"]);
      else plot(u-2,v-1,["koyyk","krokk"]);
    }
  }
  return {draw,glove};
})();
