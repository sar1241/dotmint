"use strict";

// Motion projects stay independent of flattened drawings in the pixel editor.
(() => {
  const E=motionEngine, screen=$("viewport"), ctx=screen.getContext("2d");
  const tracks=$("strip"), picker=$("rig-file");
  let cfg={...E.preset(),motion:"special"}, result=E.render(cfg), frameNo=0;
  let running=!matchMedia("(prefers-reduced-motion: reduce)").matches;
  let mode="", elapsed=0, last=0, gesture=null, flat=null, batch=null;
  const undo=[], redo=[], backgrounds={};
  let savedSettings=JSON.stringify(cfg);
  window.addEventListener("beforeunload",e=>{
    if(JSON.stringify(cfg)!==savedSettings) {e.preventDefault();e.returnValue=true;}
  });
  const current=()=>E.frameKey(cfg,frameNo);
  const edit=()=>cfg.edits[current()]||{};
  const hit=()=>result.rig.hits.find(h=>h.index===frameNo);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const active=el=>el.getAttribute("aria-pressed")==="true";
  const isLeft=()=>cfg.direction==="left";

  function showTab(tab) {
    const pixels=tab==="pixel", examples=tab==="motion";
    $("pixels").hidden=$("composer").hidden=$("pixel-nav").hidden=$("creator-bridge").hidden=!pixels;
    $("workshop").hidden=$("rig-nav").hidden=!examples;
    $("creator").hidden=$("creator-nav").hidden=tab!=="creator";
    for(const key of ["creator","pixel","motion"]) pressed($(key+"-tab"),key===tab);
    if(pixels) fit();
    else play(false);
    if(examples) present();
  }
  for(const tab of ["creator","pixel","motion"]) $(tab+"-tab").onclick=()=>showTab(tab);
  $("to-pixel").onclick=()=>{
    load(result.doc,-1,true);
    showTab("pixel");
    play(false);
    choose(frameNo,true);
    toast("도트 편집용 복사본입니다. 원래 모션은 그대로 유지돼요.");
  };

  // Save a single history entry for each committed gesture, including a drag
  // across multiple pixels. An invalid pose never replaces the current one.
  const snapshot=()=>({cfg,frameNo});
  function apply(next,index=frameNo,save=true) {
    try {
      const rendered=E.render(next);
      if(save) {
        undo.push(snapshot());
        if(undo.length>60) undo.shift();
        redo.length=0;
      }
      result=rendered;
      cfg=result.rig.config;
      frameNo=clamp(index,0,result.doc.frames.length-1);
      elapsed=0;
      flat=null;
      sync();
      return true;
    } catch(error) {
      toast(error.message);
      sync();
      return false;
    }
  }
  function restore(from,to) {
    if(!from.length) return;
    const prev=from.pop();
    to.push(snapshot());
    pause();
    apply(prev.cfg,prev.frameNo,false);
  }
  $("rig-undo").onclick=()=>restore(undo,redo);
  $("rig-redo").onclick=()=>restore(redo,undo);
  function adjust(patch) {
    const edits={...cfg.edits};
    if(patch) edits[current()]={...edit(),...patch};
    else delete edits[current()];
    apply({...cfg,edits});
  }
  function change(key,value) {
    if(key==="skin" && !$("keep-gear").checked) {
      const {motion,speed,direction,effects,edits,model}=cfg;
      apply({...E.preset(value),motion,speed,direction,effects,edits,model});
    } else if(value!==cfg[key]) apply({...cfg,[key]:value},key==="motion"?0:frameNo);
  }
  $("upgrade").onclick=()=>{
    if(apply(E.upgrade(cfg))) toast("현재 캐릭터의 자세 수정을 옮겼어요. 바뀐 자세와 타격 범위를 확인하세요.");
  };
  $("rig-default").onclick=()=>{
    const {motion,speed,direction,effects,edits,model}=cfg;
    apply({...E.preset(cfg.skin),motion,speed,direction,effects,edits,model});
  };
  const choices=[];
  function options(key,id,decorate) {
    for(const [value,item] of Object.entries(E.fields[key])) {
      const label=Array.isArray(item)?item[0]:item;
      const el=button(label,()=>change(key,value));
      el.dataset.value=value;
      el.title=label;
      if(decorate) decorate(el,value,label,item); else el.append(label);
      $(id).append(el);
      choices.push({key,value,el});
    }
  }
  options("skin","roster",(el,value,label)=>{
    const {doc}=E.render({...E.preset(value),motion:"idle"});
    const thumb=canvas();
    // Center the complete silhouette including rear-facing axes and knives.
    const rows=doc.frames[0].rows;
    const columns=Array.from({length:E.width},(_,i)=>i).filter(i=>rows.some(row=>row[i]!=="."));
    const side=Math.max(38,columns.at(-1)-columns[0]+3);
    const left=Math.max(0,Math.round((columns[0]+columns.at(-1)+1-side)/2));
    draw(thumb,rows.slice(61-side,61).map(row=>row.slice(left,left+side)),doc.palette);
    const title=document.createElement("span");
    const subtitle=document.createElement("small");
    subtitle.textContent=E.actors[value].title;
    el.title=E.actors[value].style;
    title.append(label,subtitle);
    el.append(thumb,title);
  });
  options("weapon","arsenal",(el,value,label)=>{
    const thumb=canvas(), colors=E.colors(E.preset());
    thumb.width=thumb.height=28;
    const pen=thumb.getContext("2d");
    rigWeapons.draw({hand:[7,20],angle:-45,phase:1},{weapon:value},(x,y,k)=>{
      pen.fillStyle=colors[k];
      pen.fillRect(x,y,1,1);
    });
    el.append(thumb,label.split(" ").at(-1));
  });
  for(const key of ["metal","dye","trail"]) {
    options(key,"rig-"+key,(el,value,label,item)=>{
      const colors=item[1].split(" ");
      el.style.background="linear-gradient(135deg,#"+colors[3]+" 50%,#"+colors[2]+" 50%)";
    });
  }
  for(const key of ["armor","cape"]) {
    const el=$("rig-"+key);
    for(const [id,label] of Object.entries(E.fields[key])) el.add(new Option(label,id));
    el.onchange=()=>change(key,el.value);
  }
  options("motion","motion-list");
  options("effects","rig-effects");
  $("rig-speed").oninput=()=>{$("rate").textContent=(+$("rig-speed").value).toFixed(2)+"×";};
  $("rig-speed").onchange=()=>change("speed",+$("rig-speed").value);
  $("rig-flip").onclick=()=>change("direction",isLeft()?"right":"left");
  for(const id of ["rig-bg","rig-ink","rig-bones"]) $(id).onclick=()=>{toggle($(id));present();};

  function modeSet(value) {
    mode=mode===value?"":value;
    if(mode) pause();
    pressed($("pose-mode"),mode==="pose");
    pressed($("hit-mode"),mode==="hit");
    $("stage").dataset.edit=mode;
    $("tuning").hidden=!mode;
    $("rotate").hidden=mode!=="pose";
    $("no-hit").hidden=mode!=="hit";
    present();
  }
  $("pose-mode").onclick=()=>modeSet("pose");
  $("hit-mode").onclick=()=>modeSet("hit");
  $("no-hit").onclick=()=>adjust({off:true});
  $("reset-pose").onclick=()=>adjust(null);
  $("rig-angle").oninput=()=>{$("degrees").textContent=$("rig-angle").value+"°";};
  $("rig-angle").onchange=()=>adjust({angle:+$("rig-angle").value});
  $("hold").onchange=()=>{
    const el=$("hold");
    if(el.validity.valid && el.value) adjust({ms:+el.value});
    else {toast("기본 시간은 20~5000ms, 10ms 단위로 입력하세요.");present();}
  };
  $("hold").onkeydown=e=>{if(e.key==="Enter") e.target.blur();};

  function boxAttr(b) {
    const rect=$("impact");
    rect.style.display=b && mode==="hit"?"":"none";
    if(b) for(const key of ["x","y","w","h"])
      rect.setAttribute(({w:"width",h:"height"})[key]||key,b[key]);
  }
  const offsets={
    hand:["dx","dy"],head:["hx","hy"],hip:["px","py"],
    front:["tx","ty"],rear:["rx","ry"],far:["fx","fy"]
  };
  const pinNames=["shoulder","elbow","other","farElbow","rearKnee","frontKnee"];
  const pins=pinNames.map(()=>{
    const pin=document.createElementNS("http://www.w3.org/2000/svg","circle");
    pin.setAttribute("r",".78");
    $("bone-pins").append(pin);
    return pin;
  });
  function poseAttr(parts) {
    const g=$("joints");
    const visible=mode==="pose" || (active($("rig-bones")) && mode!=="hit");
    g.style.display=visible?"":"none";
    if(!visible) return;
    const chains=[["head","shoulder","elbow","hand"],["shoulder","hip"]];
    if(parts.other) chains.push(["head","other","farElbow","far"],["other","hip"],
      ["hip","frontHip","frontKnee","front"],["hip","rearHip","rearKnee","rear"]);
    const path=chains.map(chain=>"M"+chain.map(k=>parts[k].map(v=>v+.5).join(",")).join("L")).join("");
    for(const id of ["bone-shadow","bone-lines"]) $(id).setAttribute("d",path);
    function pin(el,key) {
      const point=parts[key];
      el.style.display=point?"":"none";
      if(point) {
        el.setAttribute("cx",point[0]+.5);
        el.setAttribute("cy",point[1]+.5);
      }
    }
    pins.forEach((el,i)=>pin(el,pinNames[i]));
    g.querySelectorAll("[data-part]").forEach(el=>pin(el,el.dataset.part));
  }
  function position(e) {
    const r=screen.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX-r.left)*96/r.width),0,95),
      clamp(Math.floor((e.clientY-r.top)*64/r.height),0,63)];
  }
  function rectAt(x,y) {
    const {x0,y0}=gesture;
    return {x:Math.min(x,x0),y:Math.min(y,y0),w:Math.abs(x-x0)+1,h:Math.abs(y-y0)+1};
  }
  screen.onpointerdown=e=>{
    if(!mode || e.button || gesture) return;
    pause();
    const [x0,y0]=position(e);
    const parts=result.joints[frameNo];
    const dist=k=>Math.hypot(x0-parts[k][0],y0-parts[k][1]);
    const keys=cfg.model==="classic"?["hand","head"]:Object.keys(offsets);
    const key=keys.reduce((a,b)=>dist(b)<dist(a)?b:a);
    if(mode==="pose" && dist(key)>4) return;
    gesture={x0,y0,key,id:e.pointerId};
    screen.setPointerCapture(e.pointerId);
  };
  function drag(e,commit) {
    if(!gesture || gesture.id!==e.pointerId) return;
    const [x,y]=position(e);
    const {x0,y0,key}=gesture;
    if(mode==="hit") {
      const box=rectAt(x,y);
      boxAttr(box);
      if(commit) adjust({box:[isLeft()?96-box.x-box.w:box.x,box.y,box.w,box.h],off:false});
    } else {
      const [a,b]=offsets[key];
      const sign=isLeft()?-1:1;
      const dx=edit()[a]||0, dy=edit()[b]||0;
      const j=result.joints[frameNo];
      const limit=key==="front" || key==="rear" ? Math.min(5,dy+55-j[key][1]) : 5;
      const u=clamp(dx+sign*(x-x0),-5,5), v=clamp(dy+y-y0,-5,limit);
      const patch={[a]:u,[b]:v};
      if(commit) {
        if(u!==dx || v!==dy) adjust(patch);
      } else if(gesture.u!==u || gesture.v!==v) {
        // Preview the solved pose, not only the dragged endpoint. A drag
        // remains one undo step even when crossing many pixels.
        gesture.u=u;gesture.v=v;
        const ink=active($("rig-ink"));
        const edits={...cfg.edits,[current()]:{...edit(),...patch}};
        try {
          const draft=E.render({...cfg,edits,effects:ink?"none":cfg.effects});
          paintStage(ctx,draft,frameNo,ink,active($("rig-bg")));
          poseAttr(draft.joints[frameNo]);
        } catch { present(); }
      }
    }
    if(commit) gesture=null;
  }
  screen.onpointermove=e=>drag(e,false);
  screen.onpointerup=e=>drag(e,true);
  screen.onlostpointercapture=()=>{gesture=null;present();};

  function paintStage(ctx,data,i,ink,showBg) {
    const {doc,joints,rig}=data, f=doc.frames[i], j=joints[i];
    const bg=backgrounds[rig.config.skin];
    ctx.clearRect(0,0,96,64);
    if(ink) {
      ctx.fillStyle="#d9dfdf";
      ctx.fillRect(0,0,96,64);
      const black=Object.fromEntries(Object.keys(doc.palette).map(k=>[k,"#171a29"]));
      paint(ctx,f.rows,black);
    } else {
      if(showBg && bg?.naturalWidth) {
        ctx.drawImage(bg,0,0);
        const lift=j.front?55-Math.max(j.front[1],j.rear[1]):52-j.hip[1];
        const r=clamp((rig.config.skin==="oni"?14:10)-Math.round(lift/3),4,14);
        ctx.fillStyle="#110d27a8";
        ctx.fillRect(j.hip[0]-r,58,r*2+1,1);
        ctx.fillRect(j.hip[0]-r+3,59,r*2-5,1);
      }
      paint(ctx,f.rows,doc.palette);
    }
  }
  function present() {
    const {doc,joints}=result, f=doc.frames[frameNo], j=joints[frameNo], box=hit();
    const ink=active($("rig-ink"));
    if(ink && !flat) flat=E.render({...cfg,effects:"none"});
    paintStage(ctx,ink?flat:result,frameNo,ink,active($("rig-bg")));
    boxAttr(box);
    poseAttr(j);
    $("counter").textContent=two(frameNo+1)+" / "+two(doc.frames.length);
    $("frame-time").textContent=f.ms+" ms";
    $("scrub").value=frameNo;
    $("no-hit").disabled=!box;
    $("reset-pose").disabled=!cfg.edits[current()];
    $("edit-tip").textContent=mode==="pose"?
      (j.front?"머리·양손·골반·발목을 드래그하세요 (±5px).":"머리와 손의 점을 드래그하세요 (±5px)."):
      box?"판정  "+box.x+", "+box.y+"  ·  "+box.w+" × "+box.h+" px":"화면을 드래그해 공격 범위를 그리세요.";
    if(mode) {
      $("hold").value=edit().ms ?? result.baseMs[frameNo];
      $("rig-angle").value=edit().angle||0;
      $("degrees").textContent=$("rig-angle").value+"°";
    }
    const btn=tracks.children[frameNo];
    const prev=tracks.querySelector('[aria-pressed="true"]');
    if(prev) pressed(prev,false);
    if(btn) {
      pressed(btn,true);
      const start=btn.offsetLeft, end=start+btn.offsetWidth;
      if(start<tracks.scrollLeft || end>tracks.scrollLeft+tracks.clientWidth)
        tracks.scrollLeft=start-8;
    }
    for(const el of $("hit-links").children) pressed(el,+el.dataset.frame===frameNo);
  }
  function seek(i) {
    pause();
    frameNo=(i+result.doc.frames.length)%result.doc.frames.length;
    present();
  }
  function sync() {
    const {doc,rig}=result;
    for(const {el,key,value} of choices) pressed(el,cfg[key]===value);
    for(const key of ["armor","cape","speed"]) $("rig-"+key).value=cfg[key];
    $("rig-speed").oninput();
    pressed($("rig-flip"),isLeft());
    $("rig-undo").disabled=!undo.length;
    $("rig-redo").disabled=!redo.length;
    const classic=cfg.model==="classic";
    $("classic-info").hidden=!classic;
    const special=$("motion-list").querySelector('[data-value="special"]');
    special.hidden=classic;
    special.title=E.actors[cfg.skin].title+" · "+E.actors[cfg.skin].style;
    $("rig-name").textContent=E.skins[cfg.skin][0]+" · "+E.label(cfg);
    $("batch-mode").options[2].disabled=classic;
    if(classic && $("batch-mode").value==="roster") $("batch-mode").value="moves";
    $("batch-mode").options[1].textContent="현재 캐릭터의 동작 "+E.actions(cfg).length+"개 모두";
    $("batch-info").textContent="첫 번째는 현재 캐릭터입니다. 나머지는 기본 체형 5종과 장비, 배색을 조합합니다. "+
      (classic?"직접 수정한 자세와 판정도 함께 적용됩니다.":"자세와 판정 수정은 해당 체형에만 적용됩니다.");
    $("scrub").max=doc.frames.length-1;
    $("duration").textContent=(doc.frames.reduce((s,f)=>s+f.ms,0)/1000).toFixed(2)+"s";
    $("hit-links").replaceChildren();
    rig.hits.forEach(({index},n)=>{
      const el=button((n+1)+"타로 이동",()=>seek(index));
      el.textContent=(n+1)+"타";
      el.dataset.frame=index;
      $("hit-links").append(el);
    });
    tracks.replaceChildren();
    doc.frames.forEach((f,i)=>{
      const el=button((i+1)+"번 자세",()=>seek(i));
      const thumb=canvas();
      draw(thumb,f.rows,doc.palette);
      const label=document.createElement("span");
      label.textContent=two(i+1);
      el.classList.toggle("contact",rig.hits.some(h=>h.index===i));
      el.classList.toggle("altered",!!cfg.edits[E.frameKey(cfg,i)]);
      el.append(thumb,label);
      tracks.append(el);
    });
    present();
  }

  // Compare real time and equal frame numbers independently. At the same
  // nominal contact pose, different weapons may still be in the windup.
  const group=$("lineup"), groupTime=$("group-seek"), other=$("group-weapon");
  const syncFrames=$("group-sync"), silhouette=$("group-flat");
  let samples=[], groupClock=0, groupRun=false, groupEnd=0;
  for(const [id,label] of Object.entries(E.weapon)) other.add(new Option(label,id));
  function groupPlay(running) {
    groupRun=running;
    $("group-play").replaceChildren(icon(running?"pause":"play"));
    $("group-play").setAttribute("aria-label",running?"비교 일시 정지":"비교 재생");
  }
  function groupDraw() {
    const same=syncFrames.checked;
    const getIndex=({ends})=>{
      const n=ends.findIndex(t=>t>groupClock);
      return n<0?ends.length-1:n;
    };
    const first=getIndex(samples[0]);
    for(const sample of samples) {
      const i=same?first:getIndex(sample);
      if(i===sample.prev) continue;
      sample.prev=i;
      paintStage(sample.ctx,sample.data,i,silhouette.checked,true);
    }
    groupTime.max=same?samples[0].ends.length-1:groupEnd;
    groupTime.value=same?first:groupClock;
    $("group-mark").textContent=same?two(first+1)+" / "+two(samples[0].ends.length):(groupClock/1000).toFixed(2)+"s";
  }
  function buildGroup() {
    const {motion,direction,speed,edits,effects,skin,model}=cfg;
    const configs=[cfg,...Object.keys(E.skins).filter(key=>key!==skin).map(key=>({
      ...E.preset(key),motion,direction,speed,edits,effects,model,
      ...($("group-lock").checked?{weapon:cfg.weapon}:{})
    })),{...cfg,weapon:other.value}];
    try {
      samples=configs.map((c,n)=>{
        const data=E.render(silhouette.checked?{...c,effects:"none"}:c);
        const view=canvas(), card=document.createElement("figure"), caption=document.createElement("figcaption");
        view.width=96;view.height=64;
        let time=0;
        const ends=data.doc.frames.map(f=>time+=f.ms);
        const title=n===5?"무기 비교":E.skins[c.skin][0];
        const duration=document.createElement("small");
        duration.textContent=(time/1000).toFixed(2)+"s";
        caption.append(title+" · "+(n!==5 && motion==="special"?E.label(c):E.weapon[c.weapon]),duration);
        caption.title=E.weapon[c.weapon]+" · "+E.actors[c.skin].style;
        card.append(view,caption);
        return {card,data,ends,ctx:view.getContext("2d")};
      });
    } catch(error) {
      group.close();
      toast("다른 장비에 적용할 수 없는 자세가 있어요. "+error.message);
      return false;
    }
    $("group-view").replaceChildren(...samples.map(x=>x.card));
    groupEnd=Math.max(...samples.map(x=>x.ends.at(-1)));
    groupClock=0;
    groupDraw();
    return true;
  }
  $("lineup-open").onclick=()=>{
    other.value=cfg.weapon==="axe"?"sword":"axe";
    silhouette.checked=active($("rig-ink"));
    groupPlay(running);
    if(buildGroup()) {
      if(!running) groupClock=samples[0].ends[frameNo-1]||0;
      groupDraw();
      group.showModal();
    }
  };
  group.onclose=()=>{samples=[];groupRun=false;};
  $("group-play").onclick=()=>groupPlay(!groupRun);
  groupTime.oninput=()=>{
    groupPlay(false);
    groupClock=syncFrames.checked?(samples[0].ends[+groupTime.value-1]||0):+groupTime.value;
    groupDraw();
  };
  syncFrames.onchange=groupDraw;
  $("group-lock").onchange=other.onchange=silhouette.onchange=()=>{
    const t=groupClock;
    if(buildGroup()) {groupClock=t;groupDraw();}
  };

  function pause(value=true) {
    running=!value;
    last=performance.now();
    elapsed=0;
    $("rig-play").replaceChildren(icon(running?"pause":"play"));
    $("rig-play").setAttribute("aria-label",running?"일시 정지":"재생");
    if(running && mode) modeSet(mode);
  }
  $("rig-play").onclick=()=>pause(running);
  $("rig-prev").onclick=()=>seek(frameNo-1);
  $("rig-next").onclick=()=>seek(frameNo+1);
  $("scrub").oninput=()=>seek(+$("scrub").value);
  function tick(now) {
    if(group.open && groupRun && !document.hidden) {
      const length=syncFrames.checked?samples[0].ends.at(-1):groupEnd;
      groupClock=(groupClock+clamp(now-last,0,250))%(length+250);
      groupDraw();
    }
    if(running && !$("workshop").hidden && !document.hidden && !document.querySelector("dialog[open]")) {
      elapsed+=clamp(now-last,0,250);
      const frames=result.doc.frames;
      let i=frameNo;
      while(elapsed>=frames[i].ms) {
        elapsed-=frames[i].ms;
        i=(i+1)%frames.length;
      }
      if(i!==frameNo) {frameNo=i;present();}
    }
    last=now;
    requestAnimationFrame(tick);
  }
  document.addEventListener("keydown",e=>{
    if($("workshop").hidden || gesture || document.querySelector("dialog[open]") ||
       e.target.matches("input,select") || e.altKey) return;
    if(e.ctrlKey || e.metaKey) {
      if(e.key.toLowerCase()==="z") {e.preventDefault();$(e.shiftKey?"rig-redo":"rig-undo").click();}
    } else if(e.key===" " || e.key==="ArrowLeft" || e.key==="ArrowRight") {
      e.preventDefault();
      if(e.key===" ") {if(!e.repeat) pause(running);}
      else seek(frameNo+(e.key==="ArrowLeft"?-1:1));
    }
  });

  $("rig-open").onclick=()=>picker.click();
  picker.onchange=async()=>{
    const file=picker.files[0];
    picker.value="";
    if(!file) return;
    try {
      if(file.size>1024*1024) throw Error("1 MB 이하 모션 설정 파일을 선택하세요.");
      const imported=E.parse(JSON.parse(await file.text()));
      if(apply(imported,0)) {
        savedSettings=JSON.stringify(cfg);
        toast("모션 설정을 불러왔어요.");
      }
    } catch(error) {toast("모션을 열 수 없어요. .motion.json 파일을 확인하세요.");}
  };
  $("rig-export").onclick=()=>{
    $("rig-summary").textContent=[E.skins[cfg.skin][0],E.weapon[cfg.weapon],E.label(cfg),
      result.doc.frames.length+"장",$("duration").textContent].join(" · ");
    $("rig-save").showModal();
  };
  async function save(make,suffix) {
    $("rig-save").close();
    const {doc,rig}=result;
    try {
      download(await make(doc,rig),suffix,doc.name);
      // A game ZIP deliberately omits edits outside the current clip.
      if(suffix===".motion.json") savedSettings=JSON.stringify(rig.config);
    }
    catch(error) {toast(error.message);}
  }
  $("pack-one").onclick=()=>save(gamePackage,"-game.zip");
  $("save-motion").onclick=()=>save((_,rig)=>motionJSON(rig),".motion.json");
  $("save-gif").onclick=()=>save(doc=>new Blob([encodeGIF(doc,8)],{type:"image/gif"}),".gif");

  const modal=$("batch"), bar=$("batch-bar"), state=$("batch-state");
  $("batch-open").onclick=()=>{
    $("batch-mode").onchange();
    modal.showModal();
  };
  $("batch-mode").onchange=()=>{
    $("batch-looks").hidden=$("batch-mode").value!=="looks";
    $("batch-roster").hidden=$("batch-mode").value!=="roster";
    state.textContent="";
  };
  $("cancel-batch").onclick=()=>batch?batch.abort():modal.close();
  modal.oncancel=e=>{if(batch) {e.preventDefault();batch.abort();}};
  $("run-batch").onclick=async()=>{
    if(batch) return;
    const choice=$("batch-mode").value;
    const allMoves=actor=>E.actions(actor).map(motion=>({...actor,motion}));
    let jobs, slug;
    if(choice==="roster") {
      const {speed,direction,effects,edits}=cfg;
      jobs=Object.keys(E.skins).flatMap(skin=>allMoves({...E.preset(skin),speed,direction,effects,edits}));
      slug="characters";
    } else if(choice==="moves") {
      jobs=allMoves(cfg);
      slug=cfg.skin;
    } else {
      if(!$("quantity").reportValidity()) return;
      jobs=E.variants(cfg,+$("quantity").value,$("fixed-tool").checked);
      slug=cfg.motion;
    }
    batch=new AbortController();
    const controls=modal.querySelectorAll("select,input,#run-batch");
    controls.forEach(el=>el.disabled=true);
    bar.hidden=false;
    bar.max=jobs.length;
    function progress(done,total) {
      bar.value=done;
      state.textContent=done+" / "+total+"개 생성";
    }
    progress(0,jobs.length);
    try {
      const blob=await motionPackage(jobs,E.render,progress,batch.signal);
      download(blob,".zip","dotmint-"+slug+"-"+jobs.length);
      modal.close();
      toast(jobs.length+"개를 ZIP으로 내보냈어요.");
    } catch(error) {
      if(batch.signal.aborted) modal.close();
      else state.textContent=error.message;
    } finally {
      controls.forEach(el=>el.disabled=false);
      batch=null;
      bar.hidden=true;
    }
  };
  for(const [key,url] of Object.entries(rigStages)) {
    const img=backgrounds[key]=new Image();
    img.onload=()=>{if(cfg.skin===key) present();};
    img.src=url;
  }
  pause(!running);
  sync();
  showTab("creator");
  requestAnimationFrame(tick);
})();
