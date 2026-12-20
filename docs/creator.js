"use strict";

(() => {
  const moves = Array.from(all("[data-action]"), el => el.dataset.action);
  const weapons = Array.from($("creator-weapon").options, opt => opt.value);
  const parts = {
    head:["머리","#ffdf87"], hip:["골반","#ff8a80"], hand:["앞손","#80f0c4"],
    backHand:["뒷손","#c1a5ff"], foot:["앞발","#72caff"], backFoot:["뒷발","#ff94cf"]
  };
  const defaults = {action:"run",speed:1,amount:1,direction:"right",weapon:"none",effects:true};
  const dimensions = doc => [doc.frames[0].rows[0].length,doc.frames[0].rows.length];
  const sizeLabel = doc => dimensions(doc).join(" × ")+" px";
  const filled = f => f.rows.some(s => /[^.]/.test(s));
  const single = (doc,i) => ({...doc,frames:[doc.frames[i]]});
  const currentButton = action => document.querySelector('[data-action="'+action+'"]');
  const attack = action => action==="slash" || action==="combo";
  const equals = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const drawingArea = $("vista-actor");
  const past=[], future=[];
  let project, lastSaved, clip, info, current=0, running=!reduced.matches;
  let theme="dusk", elapsed=0, then=0, editing, variant=0;

  // Projects are immutable snapshots. Unchanged source pixels and other
  // actions' edits are shared, including between undo steps.
  function fresh(source,settings=defaults) {
    validate(source);
    return {kind:"dotmint-character",version:1,source,points:customMotion.detect(source),
      settings, moves:{}, clips:{}};
  }
  function checkProject(p) {
    const invalid = () => {throw Error("캐릭터 프로젝트의 버전, 관절 또는 동작 설정을 확인하세요.");};
    const record = v => v && typeof v==="object" && !Array.isArray(v);
    const keys = (v,names) => record(v) && Object.keys(v).length===names.length &&
      names.every(k => Object.hasOwn(v,k));
    function checkSettings(v,key) {
      if(!keys(v,Object.keys(defaults)) || !moves.includes(v.action) || (key && key!==v.action) ||
         !weapons.includes(v.weapon) || !["left","right"].includes(v.direction) ||
         typeof v.effects!=="boolean" || !Number.isFinite(v.speed) || v.speed<.5 || v.speed>2 ||
         !Number.isFinite(v.amount) || v.amount<.5 || v.amount>1.5) invalid();
    }
    if(!keys(p,["kind","version","source","points","settings","moves","clips"]) ||
       p.kind!=="dotmint-character" || p.version!==1 || !record(p.moves) || !record(p.clips) ||
       !keys(p.points,Object.keys(parts))) invalid();
    validate(p.source);
    if(p.source.frames.length!==1 || !filled(p.source.frames[0])) invalid();
    const wh=dimensions(p.source);
    for(const pair of Object.values(p.points)) {
      if(!Array.isArray(pair) || pair.length!==2 ||
         pair.some((n,i) => !Number.isInteger(n) || n<0 || n>=wh[i])) invalid();
    }
    checkSettings(p.settings);
    for(const [key,v] of Object.entries(p.moves)) checkSettings(v,key);
    for(const [key,entry] of Object.entries(p.clips)) {
      if(!moves.includes(key) || !keys(entry,["doc"])) invalid();
      validate(entry.doc);
    }
    if((p.settings.action==="custom" || p.moves.custom) && !p.clips.custom) invalid();
    return p;
  }

  function makeClip(p) {
    const {settings,source,points,clips}=p;
    const edited=clips[settings.action]?.doc;
    if(settings.action==="custom") return [edited,null];
    const generated=customMotion.render(source,points,settings);
    // Only expose the generated cue positions while frame indices still match.
    if(edited && (edited.frames.length!==generated.frames.length ||
       !equals(dimensions(edited),dimensions(generated)))) return [edited,null];
    return [edited || generated,customMotion.meta(generated)];
  }
  function apply(next, at=0, history=true) {
    try {
      const [doc,meta]=makeClip(next);
      validate(doc);
      if(history && project) {
        past.push(project);
        if(past.length>28) past.shift();
        future.length=0;
      }
      project=next;
      clip=doc;
      info=meta;
      current=Math.min(at,clip.frames.length-1);
      elapsed=0;
      refresh();
      return true;
    } catch(error) {
      toast(error.message);
      if(project) syncControls();
      return false;
    }
  }
  function rewind(from,to) {
    if(!from.length) return;
    const prev=project;
    if(apply(from.at(-1),0,false)) {
      from.pop();
      to.push(prev);
      historyState();
    }
  }
  function historyState() {
    $("creator-undo").disabled=!past.length;
    $("creator-redo").disabled=!future.length;
  }
  $("creator-undo").onclick=()=>rewind(past,future);
  $("creator-redo").onclick=()=>rewind(future,past);

  function settingsFor(p,action) {
    if(action===p.settings.action) return p.settings;
    if(p.moves[action]) return p.moves[action];
    const base=p.settings.action==="custom" || action==="custom" ? defaults : p.settings;
    const weapon=attack(action) && base.weapon==="none" ? "sword" : base.weapon;
    return {...base,action,weapon};
  }
  function switchSettings(change,reset=false) {
    const old=project.settings, action=change.action || old.action;
    const base=settingsFor(project,action);
    const settings=reset ? {...defaults,action,weapon:attack(action)?"sword":"none"} : {...base,...change};
    if(!reset && equals(settings,old)) return;
    const clips={...project.clips};
    if(action!=="custom" && clips[action] && (reset || !equals(settings,base))) {
      if(!reset && ["weapon","amount","effects"].every(k=>settings[k]===base[k])) {
        // Playback adjustments can be applied directly to hand-painted cells.
        const {doc}=clips[action];
        const frames=doc.frames.map(f=>({
          ms:Math.min(5000,Math.max(20,10*Math.round(f.ms*base.speed/settings.speed/10))),
          rows:settings.direction===base.direction ? f.rows : f.rows.map(r=>[...r].reverse().join(""))
        }));
        clips[action]={doc:{...doc,frames}};
      } else {
        if(!confirm("이 동작을 다시 만들면 손으로 수정한 프레임이 교체돼요. 계속할까요?")) {
          syncControls();
          return;
        }
        delete clips[action];
      }
    }
    const savedMoves={...project.moves,[old.action]:old};
    delete savedMoves[action];
    apply({...project,settings,moves:savedMoves,clips},action===old.action ? current : 0);
  }

  // The preview uses the same unfiltered cells as the sheet. The pivot,
  // zoom and contact plane stay fixed throughout the entire clip.
  function showFrame() {
    const w=drawingArea.width, h=drawingArea.height;
    if(!w || !h || !clip) return;
    const ctx=drawingArea.getContext("2d");
    ctx.clearRect(0,0,w,h);
    const [cw,ch]=dimensions(clip);
    const [px,py]=info?.pivot || [cw/2,ch];
    const floor=Math.round(h*121/150);
    const fit=Math.min(h*.68/ch,w*.84/cw,(floor-4)/Math.max(1,py),(h-floor-3)/Math.max(1,ch-py));
    const scale=fit>=1?Math.floor(fit):fit;
    const x=Math.round((w-cw*scale)/2), y=Math.round(floor-py*scale);
    if(theme!=="clear") {
      ctx.fillStyle="rgba(12,12,35,.54)";
      ctx.beginPath();
      ctx.ellipse(x+px*scale,floor,Math.min(w*.14,scale*dimensions(project.source)[0]*.35),h*.019,0,0,2*Math.PI);
      ctx.fill();
    }
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage($("creator-frames").children[current].querySelector("canvas"),x,y,
      Math.round(cw*scale),Math.round(ch*scale));
  }
  new ResizeObserver(()=>{
    const {width,height}=drawingArea.getBoundingClientRect();
    drawingArea.width=Math.round(width*devicePixelRatio);
    drawingArea.height=Math.round(height*devicePixelRatio);
    showFrame();
  }).observe(drawingArea);
  function backdrop(key) {
    theme=key;
    for(const b of all("[data-scene]")) pressed(b,b.dataset.scene===theme);
    $("vista-sky").hidden=theme==="clear";
    if(theme!=="clear") pixelVista.draw($("vista-sky").getContext("2d"),theme);
    showFrame();
  }
  for(const b of all("[data-scene]")) b.onclick=()=>backdrop(b.dataset.scene);
  function playClip(value) {
    running=value;
    $("creator-play").disabled=clip.frames.length===1;
    const on=running && clip.frames.length>1;
    $("creator-play").replaceChildren(icon(on?"pause":"play"));
    $("creator-play").setAttribute("aria-label",on?"일시 정지":"재생");
  }
  function present(n,manual=false) {
    const rail=$("creator-frames");
    if(manual) {playClip(false); elapsed=0;}
    pressed(rail.children[current],false);
    current=(n+clip.frames.length)%clip.frames.length;
    const b=rail.children[current];
    pressed(b,true);
    const x=b.getBoundingClientRect().left-rail.getBoundingClientRect().left;
    if(x<0 || x+b.offsetWidth>rail.clientWidth) rail.scrollLeft+=x-8;
    $("creator-index").textContent=two(current+1)+" / "+two(clip.frames.length);
    $("creator-scrub").value=current;
    showFrame();
  }
  function tick(now) {
    if(running && clip.frames.length>1 && !$("creator").hidden &&
       !document.hidden && !document.querySelector("dialog[open]")) {
      elapsed+=Math.min(250,now-then);
      let n=current;
      while(elapsed>=clip.frames[n].ms) {
        elapsed-=clip.frames[n].ms;
        n=(n+1)%clip.frames.length;
      }
      if(current!==n) present(n);
    }
    then=now;
    requestAnimationFrame(tick);
  }
  $("creator-play").onclick=()=>playClip(!running);
  $("creator-prev").onclick=()=>present(current-1,true);
  $("creator-next").onclick=()=>present(current+1,true);
  $("creator-scrub").oninput=e=>present(+e.target.value,true);
  document.addEventListener("keydown",e=>{
    if($("creator").hidden || document.querySelector("dialog[open]") || e.altKey ||
       e.target.matches("input,select,textarea")) return;
    if(e.ctrlKey || e.metaKey) {
      if(e.key.toLowerCase()==="z") {e.preventDefault(); $(e.shiftKey?"creator-redo":"creator-undo").click();}
    } else if(["ArrowLeft","ArrowRight"," "].includes(e.key)) {
      e.preventDefault();
      $(e.key===" "?"creator-play":e.key==="ArrowLeft"?"creator-prev":"creator-next").click();
    }
  });
  function sliderText() {
    $("speed-view").textContent=(+$("creator-speed").value/100).toFixed(2)+"×";
    $("amount-view").textContent=$("creator-amount").value+"%";
  }
  function syncControls() {
    const {settings:s,clips}=project;
    const imported=s.action==="custom";
    for(const el of all("[data-action]")) {
      const key=el.dataset.action;
      pressed(el,key===s.action);
      el.toggleAttribute("data-edited",!!clips[key] && key!=="custom");
    }
    currentButton("custom").hidden=!clips.custom;
    for(const id of ["creator-speed","creator-amount","creator-weapon","creator-effects","face-left","creator-reset"]) {
      $(id).disabled=imported;
    }
    $("creator-speed").value=s.speed*100;
    $("creator-amount").value=s.amount*100;
    $("creator-weapon").value=s.weapon;
    $("creator-effects").checked=s.effects;
    pressed($("face-left"),s.direction==="left");
    $("edited-hint").hidden=imported || !clips[s.action];
    $("creator-title").textContent=currentButton(s.action).textContent;
    sliderText();
    historyState();
  }
  function refresh() {
    syncControls();
    const {source}=project;
    draw($("base-thumb"),source.frames[0].rows,source.palette);
    $("base-size").textContent=sizeLabel(source);
    $("clip-size").textContent=sizeLabel(clip);
    $("clip-count").textContent=clip.frames.length+" 프레임";
    $("creator-duration").textContent=(clip.frames.reduce((t,f)=>t+f.ms,0)/1000).toFixed(2)+" s";
    $("creator-scrub").max=clip.frames.length-1;
    const rail=$("creator-frames");
    rail.replaceChildren(...clip.frames.map((f,i)=>{
      const el=button((i+1)+"번 프레임, "+f.ms+"ms",()=>present(i,true));
      const label=document.createElement("span"), time=document.createElement("small"), cell=canvas();
      draw(cell,f.rows,clip.palette);
      label.textContent=two(i+1);
      time.textContent=f.ms+" ms";
      el.append(label,cell,time);
      return el;
    }));
    $("contact-jumps").replaceChildren(...(info?.hits || []).map(({index:i},j)=>{
      const el=button((j+1)+"타로 이동",()=>present(i,true));
      el.textContent=(j+1)+"타";
      rail.children[i].classList.add("contact");
      return el;
    }));
    rail.scrollLeft=0;
    playClip(running);
    present(current);
  }
  for(const b of all("[data-action]")) b.onclick=()=>switchSettings({action:b.dataset.action});
  for(const key of ["speed","amount"]) {
    $("creator-"+key).oninput=sliderText;
    $("creator-"+key).onchange=e=>switchSettings({[key]:+e.target.value/100});
  }
  $("creator-weapon").onchange=e=>switchSettings({weapon:e.target.value});
  $("creator-effects").onchange=e=>switchSettings({effects:e.target.checked});
  $("face-left").onclick=()=>switchSettings({direction:project.settings.direction==="left"?"right":"left"});
  $("creator-reset").onclick=()=>switchSettings({},true);
  $("creator-help").onclick=()=>$("creator-guide").showModal();

  // Parse motion independently so trying another move never re-rolls a face.
  function instructions(text) {
    const t=text.toLowerCase();
    const match=rules=>rules.find(([pattern])=>pattern.test(t))?.[1];
    const action=match([
      [/콤보|연격|연속 공격|[3삼세]\s*(단|타|번)|combo|triple/,"combo"],
      [/피격|맞는|맞아|맞고|넉백|hurt|hit reaction/,"hurt"],
      [/공격|휘두|베기|베어|내리치|찌르|slash|attack|strike/,"slash"],
      [/점프|도약|뛰어오|jump|leap/,"jump"],[/달리|달려|달린|뛰|질주|run|sprint/,"run"],
      [/걷|걸어|걸음|walk/,"walk"],[/부유|떠다|공중|둥둥|float|hover/,"float"],
      [/대기|가만|숨쉬|호흡|idle/,"idle"]
    ]);
    const weapon=match([
      [/맨손|무기 없이|unarmed/,"none"],[/대검|양손검|great\s*sword/,"greatsword"],
      [/단검|나이프|dagger|knife/,"dagger"],[/망치|해머|hammer/,"hammer"],
      [/장창|창(으로|을|질|찌|잡|\s|$)|spear/,"spear"],[/장검|검(으|을|술|\s|$)|칼|sword/,"sword"]
    ]);
    const change={};
    if(action) change.action=action;
    if(weapon) change.weapon=weapon;
    if(/왼|좌측|left/.test(t)) change.direction="left";
    if(/오른|우측|right/.test(t)) change.direction="right";
    if(/느리|천천|묵직|slow|heavy/.test(t)) change.speed=.75;
    if(/빠르|빠른|재빨|신속|fast|quick/.test(t)) change.speed=1.4;
    if(/크게|힘차|강하게|묵직|strong|heavy/.test(t)) change.amount=1.25;
    if(/작게|살짝|가볍|gentle/.test(t)) change.amount=.7;
    if(/효과|이펙트|effect/.test(t)) change.effects=!/없이|끄|off|no effect/.test(t);
    return change;
  }
  $("action-form").onsubmit=e=>{
    e.preventDefault();
    const change=instructions($("action-brief").value);
    if(!Object.keys(change).length || (!change.action && project.settings.action==="custom")) {
      toast("동작을 적어 보세요. 예) 왼쪽으로 빠르게 달리기, 창으로 3단 콤보");
      return;
    }
    switchSettings(change);
  };
  function generateCharacter(other=false) {
    const brief=$("character-brief").value.trim();
    if(!brief) return toast("만들고 싶은 캐릭터의 모습을 적어 주세요.");
    variant=other ? variant+1 : 0;
    const source=characterMaker.create(brief,variant);
    const change=instructions(brief);
    const settings={...defaults,...change};
    if(attack(settings.action) && !change.weapon) settings.weapon="sword";
    if(apply(fresh(source,settings))) $("action-brief").value="";
  }
  $("character-form").onsubmit=e=>{e.preventDefault(); generateCharacter();};
  $("vary-character").onclick=()=>generateCharacter(true);
  $("character-brief").onkeydown=e=>{
    if(e.key==="Enter" && !e.shiftKey && !e.isComposing) {e.preventDefault();generateCharacter();}
  };
  for(const brief of [$("character-brief").value,"은발에 남색 망토를 입은 달빛 마법사",
    "붉은 투구와 황금 갑옷을 입은 사막 전사","보라색 후드에 초록 눈을 가진 고양이 도적"]) {
    const doc=characterMaker.create(brief);
    const el=button(brief,()=>{$("character-brief").value=brief;generateCharacter();});
    const thumb=canvas();
    el.title=brief;
    draw(thumb,doc.frames[0].rows,doc.palette);
    el.append(thumb);
    $("looks").append(el);
  }

  // Hand drawing and per-frame retouching use the full pixel editor.
  const transferHint="선택한 프레임 한 장을 내 캐릭터의 기준 그림으로 사용할 수 있어요.";
  function endTransfer() {
    editing=null;
    $("apply-frames").hidden=true;
    $("bridge-info").textContent=transferHint;
    $("use-pixel").textContent="이 그림으로 움직이기";
  }
  endTransfer();
  document.addEventListener("pixel-document",endTransfer);
  function sendToEditor(doc,mode,at=0) {
    if(dirty() && !confirm("도트 편집에 저장하지 않은 작업이 있어요. 새 그림을 열까요? 실행 취소로 돌아갈 수 있어요.")) return;
    load(doc,-1,true);
    saved=JSON.stringify(sprite);
    $("pixel-tab").click();
    window.scrollTo(0,0);
    play(false);
    choose(at,true);
    editing={mode,project};
    $("apply-frames").hidden=mode!=="clip";
    if(mode==="clip") {
      $("bridge-info").textContent="동작 전체를 다듬고 적용하세요. 기준 그림은 유지돼요.";
      $("use-pixel").textContent="한 장을 새 캐릭터로";
    } else if(mode==="source") {
      $("bridge-info").textContent="기준 그림을 수정한 뒤 동작에 반영하세요.";
      $("use-pixel").textContent="기준 그림 반영";
    } else {
      $("bridge-info").textContent="오른쪽을 보는 캐릭터를 그린 뒤 움직여 보세요.";
    }
  }
  $("creator-draw").onclick=()=>sendToEditor({
    name:"my-character",
    palette:{a:"#171528",b:"#463757",c:"#866495",d:"#fff6db",e:"#ab393e",f:"#ff7554",g:"#ffb449",h:"#ffdf99",
      i:"#105662",j:"#138e8c",k:"#6beac7",l:"#bbeaa1",m:"#304689",n:"#57adf9",o:"#b6dcff",p:"#f391c9"},
    frames:[{ms:120,rows:Array(32).fill(".".repeat(32))}]
  },"draw");
  $("edit-source").onclick=()=>sendToEditor(project.source,"source");
  $("tweak-frames").onclick=()=>sendToEditor(clip,"clip",current);

  function updatedSource(source,points) {
    if(equals(source,project.source) && equals(points,project.points)) return true;
    const {clips,settings}=project;
    if(Object.keys(clips).some(key=>key!=="custom") &&
       !confirm("기준 그림이나 관절을 바꾸면 손으로 다듬은 동작을 다시 만들어요. 계속할까요?")) return false;
    return apply({...project,source,points,clips:clips.custom?{custom:clips.custom}:{},
      settings:settings.action==="custom" ? defaults : settings});
  }
  function importArt(doc,at,allFrames) {
    validate(doc);
    const source=single(doc,at);
    const next=fresh(source,{...defaults,action:"idle"});
    if(allFrames && doc.frames.length>1) {
      next.settings={...defaults,action:"custom"};
      next.clips.custom={doc};
    } else {
      // An edge-to-edge drawing can exceed the frame limit when deformed.
      // Preserve it intact for editing or a smaller motion in that case.
      try {makeClip(next);}
      catch {next.settings={...defaults,action:"custom"}; next.clips.custom={doc:source};}
    }
    return apply(next,next.settings.action==="custom" ? at : 0);
  }
  function clearBrief() {
    $("character-brief").value=$("action-brief").value="";
    variant=0;
  }
  function finishTransfer(full) {
    if(editing?.mode!=="source" && !full) clearBrief();
    if(full || sprite.frames.length===1) saved=JSON.stringify(sprite);
    endTransfer();
    $("creator-tab").click();
    window.scrollTo(0,0);
    toast(full?"수정한 동작을 반영했어요.":"그림을 반영했어요. 관절 조정에서 손발 위치를 확인하세요.");
  }
  $("use-pixel").onclick=()=>{
    play(false);
    try {
      const source=structuredClone(single(sprite,index));
      if(editing?.mode==="source" && editing.project===project && equals(dimensions(source),dimensions(project.source))) {
        if(updatedSource(source,project.points)) finishTransfer(false);
      } else if(importArt(source,0,false)) finishTransfer(false);
    } catch(error) {toast(error.message);}
  };
  $("apply-frames").onclick=()=>{
    if(editing?.project!==project || editing.mode!=="clip") {
      toast("작업 중인 캐릭터나 동작이 바뀌었어요. 편집 원본으로 저장한 뒤 다시 여세요.");
      return;
    }
    play(false);
    const key=project.settings.action;
    const clips={...project.clips,[key]:{doc:structuredClone(sprite)}};
    if(apply({...project,clips},index)) {playClip(false);finishTransfer(true);}
  };

  // Preview the original sheet and the actual converted frame side by side.
  let sheet, sliced;
  const sliceDialog=$("slice-dialog");
  function previewSlice() {
    const result=$("slice-result");
    const value=id=>$(id).valueAsNumber;
    let valid=false;
    try {
      if(!sliced) sliced=sheet.slice({width:value("slice-width"),height:value("slice-height"),
        ms:value("slice-ms"),gap:value("slice-gap"),margin:value("slice-margin"),skipEmpty:$("slice-skip").checked});
      const {doc,quantized,translucent}=sliced;
      const n=doc.frames.length;
      $("slice-index").max=n;
      const f=doc.frames[value("slice-index")-1];
      if(!f) throw Error("기준 프레임은 1부터 "+n+"까지 선택할 수 있어요.");
      if(!filled(f)) throw Error("빈 칸이에요. 그림이 있는 프레임을 선택하세요.");
      draw($("slice-thumb"),f.rows,doc.palette);
      result.textContent=n+"장 · "+Object.keys(doc.palette).length+"색"+
        (quantized?" · 62색으로 줄였어요.":"")+(translucent?" · 반투명 픽셀은 불투명도 50% 기준으로 처리했어요.":"");
      valid=true;
    } catch(error) {result.textContent=error.message;}
    $("slice-thumb").hidden=!valid;
    result.classList.toggle("invalid",!valid);
    $("slice-import").disabled=!valid;
    $("slice-single").hidden=!valid || sliced.doc.frames.length===1;
  }
  sliceDialog.oninput=e=>{
    if(e.target.id!=="slice-index") sliced=null;
    previewSlice();
  };
  sliceDialog.onclose=()=>{sheet=sliced=null; $("slice-preview").width=0;};
  function startSlice(png) {
    sheet=png;
    sliced=null;
    png.draw($("slice-preview"));
    const divisor=n=>{for(let i=Math.min(n,128);i>1;i--) if(n%i===0) return i; return 1;};
    $("slice-width").value=divisor(png.width);
    $("slice-height").value=divisor(png.height);
    $("slice-ms").value=100;
    $("slice-gap").value=$("slice-margin").value=0;
    $("slice-index").value=1;
    $("slice-skip").checked=false;
    $("slice-info").textContent=png.width+" × "+png.height+" px · 한 칸은 1~128px, 최대 128장이에요.";
    previewSlice();
    sliceDialog.showModal();
  }
  for(const id of ["slice-import","slice-single"]) $(id).onclick=()=>{
    if(importArt(sliced.doc,+$("slice-index").value-1,id==="slice-import")) {
      clearBrief();
      sliceDialog.close();
      toast("그림을 불러왔어요. 동작을 고르면 기준 그림으로 움직여요.");
    }
  };
  $("import-png").onclick=()=>$("import-png-file").click();
  $("creator-open").onclick=()=>$("creator-file").click();
  let readId=0;
  $("creator-file").onchange=$("import-png-file").onchange=async e=>{
    const file=e.target.files[0];
    if(!file) return;
    const id=++readId;
    e.target.value="";
    try {
      if(e.target.id==="import-png-file" || file.type==="image/png" || /\.png$/i.test(file.name)) {
        const png=await spritePNG.read(file);
        if(id===readId) startSlice(png);
      } else {
        if(file.size>24*1024*1024) throw Error("24MB 이하의 프로젝트나 편집 원본을 선택하세요.");
        const data=JSON.parse(await file.text());
        if(id!==readId) return;
        if(data?.kind) {
          if(apply(checkProject(data))) {
            clearBrief();
            lastSaved=project;
            toast("캐릭터 프로젝트를 열었어요.");
          }
        } else {
          validate(data);
          const at=data.frames.findIndex(filled);
          if(at<0) throw Error("빈 그림만 있어요. 다른 파일을 선택하세요.");
          if(importArt(data,at,true)) {clearBrief();toast("스프라이트를 불러왔어요.");}
        }
      }
    } catch(error) {toast(error instanceof SyntaxError?"올바른 JSON 파일을 선택하세요.":error.message);}
  };

  const jointCanvas=$("joint-canvas"),jointDialog=$("joint-editor");
  let draft,selected,dragging;
  const jointScale=()=>jointCanvas.width/Math.max(...dimensions(project.source));
  function jointOffset() {
    const scale=jointScale();
    return dimensions(project.source).map(n=>(jointCanvas.width-n*scale)/2);
  }
  function paintJoints() {
    const ctx=jointCanvas.getContext("2d"), [ox,oy]=jointOffset(), scale=jointScale();
    const [w,h]=dimensions(project.source);
    ctx.clearRect(0,0,jointCanvas.width,jointCanvas.height);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage($("base-thumb"),ox,oy,w*scale,h*scale);
    const pos=k=>[ox+(draft[k][0]+.5)*scale,oy+(draft[k][1]+.5)*scale];
    ctx.beginPath();
    for(const key in parts) {
      ctx.moveTo(...pos("hip"));
      ctx.lineTo(...pos(key));
      pressed($("joint-list").querySelector('[data-joint="'+key+'"]'),key===selected);
    }
    ctx.lineWidth=8;
    ctx.strokeStyle="#111320bc";
    ctx.stroke();
    ctx.lineWidth=3;
    ctx.strokeStyle="#defff6";
    ctx.stroke();
    for(const key of [...Object.keys(parts).filter(k=>k!==selected),selected]) {
      ctx.beginPath();
      ctx.arc(...pos(key),key===selected?17:12,0,Math.PI*2);
      ctx.fillStyle=parts[key][1];
      ctx.fill();
      ctx.strokeStyle=key===selected?"white":"#111320";
      ctx.lineWidth=5;
      ctx.stroke();
    }
    $("joint-x").value=draft[selected][0];
    $("joint-y").value=draft[selected][1];
  }
  for(const [key,[label,tint]] of Object.entries(parts)) {
    const el=button(label,()=>{selected=key;paintJoints();});
    el.dataset.joint=key;
    const chip=document.createElement("span");
    chip.style.backgroundColor=tint;
    el.append(chip,label);
    $("joint-list").append(el);
  }
  for(const [i,id] of ["joint-x","joint-y"].entries()) {
    $(id).onchange=e=>{
      if(e.target.validity.valid && e.target.value) draft[selected][i]=+e.target.value;
      paintJoints();
    };
  }
  function moveJoint(e,start) {
    const rect=jointCanvas.getBoundingClientRect();
    const pixels=[e.clientX-rect.left,e.clientY-rect.top];
    const offset=jointOffset(), wh=dimensions(project.source);
    const scale=jointScale()*rect.width/jointCanvas.width;
    const p=pixels.map((v,i)=>v/scale-offset[i]/jointScale());
    if(start) {
      let distance=16;
      for(const key in parts) {
        const [x,y]=draft[key];
        const d=Math.hypot(p[0]-x-.5,p[1]-y-.5)*scale;
        if(d<distance) {selected=key;distance=d;}
      }
      if(distance<16) {paintJoints();return;}
    }
    draft[selected]=p.map((v,i)=>Math.min(wh[i]-1,Math.max(0,Math.floor(v))));
    paintJoints();
  }
  jointCanvas.onpointerdown=e=>{
    if(!e.isPrimary) return;
    dragging=e.pointerId;
    jointCanvas.setPointerCapture(dragging);
    moveJoint(e,true);
  };
  jointCanvas.onpointermove=e=>{if(dragging===e.pointerId) moveJoint(e,false);};
  jointCanvas.onlostpointercapture=()=>{dragging=null;};
  $("adjust-points").onclick=()=>{
    draft=structuredClone(project.points);
    selected="head";
    const [w,h]=dimensions(project.source);
    $("joint-x").max=w-1;
    $("joint-y").max=h-1;
    jointCanvas.width=jointCanvas.height=800;
    paintJoints();
    jointDialog.showModal();
  };
  $("auto-joints").onclick=()=>{draft=customMotion.detect(project.source);paintJoints();};
  $("apply-points").onclick=()=>{
    if(equals(draft,project.points) || updatedSource(project.source,draft)) jointDialog.close();
  };

  const json=value=>new Blob([JSON.stringify(value)],{type:"application/json"});
  $("creator-save").onclick=()=>{
    download(json(project),".dotmint.json",project.source.name);
    lastSaved=project;
  };
  window.addEventListener("beforeunload",e=>{
    if(project!==lastSaved) {e.preventDefault();e.returnValue=true;}
  });
  $("creator-export").onclick=()=>{
    $("creator-summary").textContent=[$("creator-title").textContent,sizeLabel(clip),clip.frames.length+"장",
      $("creator-duration").textContent].join(" · ");
    $("creator-formats").showModal();
  };
  async function savePNG(doc,suffix) {
    const c=canvas(), [w,h]=dimensions(doc);
    const cols=Math.min(8,doc.frames.length);
    c.width=w*cols;
    c.height=h*Math.ceil(doc.frames.length/cols);
    const ctx=c.getContext("2d");
    doc.frames.forEach((f,i)=>{
      ctx.setTransform(1,0,0,1,i%cols*w,Math.floor(i/cols)*h);
      paint(ctx,f.rows,doc.palette);
    });
    const blob=await new Promise(resolve=>c.toBlob(resolve));
    if(!blob) throw Error("PNG 파일을 생성하지 못했습니다.");
    download(blob,suffix,doc.name);
  }
  async function saveBundle(p) {
    const items=moves.filter(key=>key!=="custom").map(action=>{
      try {
        const [doc,meta]=makeClip({...p,settings:settingsFor(p,action)});
        return {action,doc,meta:meta || {}};
      } catch(error) {
        throw Error(currentButton(action).textContent+" · "+error.message);
      }
    });
    download(await customMoveBundle(items),"-moves.zip",p.source.name);
  }
  for(const b of all("[data-output]")) b.onclick=async()=>{
    const type=b.dataset.output, doc=clip;
    $("creator-formats").close();
    try {
      if(type==="bundle") {
        b.disabled=true;
        try {await saveBundle(project);}
        finally {b.disabled=false;}
      }
      if(type==="game") download(await customGamePackage(doc,project.settings.action,info || {}),"-game.zip",doc.name);
      if(type==="gif") download(new Blob([encodeGIF(doc,8)],{type:"image/gif"}),".gif",doc.name);
      if(type==="json") download(json(doc),".sprite.json",doc.name);
      if(type==="source") await savePNG(project.source,".png");
      if(type==="frame") await savePNG(single(doc,current),"-"+two(current+1)+".png");
      if(type==="sheet") await savePNG(doc,"-sheet.png");
    } catch(error) {toast(error.message);}
  };

  backdrop(theme);
  generateCharacter();
  lastSaved=project;
  requestAnimationFrame(tick);
})();
