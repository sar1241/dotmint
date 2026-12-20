// Local prompts build Dotmint documents. All transformations operate on copies.
const localSprites = (() => {
  const actors = {
    rabbit:/토끼|bunn(y|ies)|rabbit/, cat:/고양|냥이|냥냥|야옹|\bcat|kitten/,
    dog:/강아지|댕댕|멍멍|진돗개|시바견|puppy|\bdog/, fox:/여우|fox/,
    slime:/슬라임|젤리|slime|blob/, ghost:/유령|귀신|ghost/, bear:/곰|bear/,
    penguin:/펭귄|penguin/, dragon:/드래곤|용이|용을|(?:^|\s|아기)용(?!사)|비룡|dragon/
  };
  const heroes = {
    wizard:/마법사|마녀|마도사|술사|wizard|\bmage\b|witch/, archer:/궁수|활잡이|archer|ranger/,
    ninja:/닌자|ninja/, rogue:/도적|암살자|도둑|rogue|thief|assassin/,
    skeleton:/해골|스켈레톤|skeleton/, zombie:/좀비|zombie/, robot:/로봇|로보트|robot|mecha/,
    pirate:/해적|pirate/, viking:/바이킹|viking/, human:/모험가|사람|소년|소녀|남자|여자|병사|캐릭터|human|boy|girl|adventurer/
  };
  const items = {
    heart:/하트|심장|heart/, star:/별(?!빛)|star\b/, coin:/코인|동전|coin/,
    gem:/보석|다이아|크리스탈|수정구|gem|diamond|crystal/, chest:/상자|보물함|chest/,
    sword:/칼|검(?!정|은색|은 |은$|기|사)|sword/, shield:/방패|shield/, key:/열쇠|\bkey/,
    mushroom:/버섯|mushroom/, flower:/꽃(?!불)|장미|해바라기|꽃잎|flower|rose\b/,
    tree:/나무|tree/, apple:/사과|apple/, cake:/케이[크킹]|케익|cake/,
    rocket:/로켓|우주선|rocket/, ufo:/비행접시|ufo/, car:/자동차|차량|경주차|\bcar\b/,
    fish:/물고기|금붕어|상어|fish/, butterfly:/나비|butterfl/, bird:/참새|병아리|새가|새를|파랑새|작은 새|^새$|bird/,
    bat:/박쥐|\bbat\b/, cloud:/구름|cloud/, moon:/달빛|초승달|보름달|(?:^|\s)달(?:이|을|\s|$)|moon/,
    sun:/태양|햇님|해님|\bsun\b/
  };
  const spells = {
    fireball:/화염구|파이어볼|불덩|불꽃탄|불을?\s*뿜|fire\s*ball/,
    lightning:/번개|벼락|전기|전격|천둥|lightning|thunder/, explosion:/폭발|폭탄|터지|터뜨|explos|blast|bomb/,
    fire:/불꽃|불길|화염|모닥불|불타|불이|^불$|fire|flame/, water:/물방울|물결|파도|물보라|water|splash/,
    ice:/얼음|빙결|서리|\bice|frost/, tornado:/바람|회오리|토네이도|tornado|wind\b/,
    portal:/포탈|포털|차원문|portal/, heal:/회복|치유|힐링|힐을|heal/,
    rain:/비\s*내|빗방울|빗줄기|소나기|비가|내리는 비|^비$|\brain(?!coat)/, snow:/눈송이|눈보라|눈이?\s*내|내리는 눈|^눈$|snow/,
    smoke:/연기|안개|smoke/, magic:/마법진|마법탄|마법(?!사)|매직|magic/, slash:/검기|참격|베기|칼날|slash/,
    sparkle:/반짝|별빛|별가루|빛나|스파클|spark|glitter|twinkl/
  };
  const colors = [
    [/빨[간강]|붉|레드|red\b/, "#ed3e49"], [/주황|오렌지|orange/, "#ff812c"],
    [/황금|금빛|금색|골드|gold/, "#ffb322"], [/노[란랑]|옐로|yellow/, "#ffdc35"],
    [/연두|라임|lime/, "#aedd36"], [/초록|녹색|그린|green/, "#45c66c"],
    [/민트|에메랄드|청록|mint|teal/, "#29d7b1"], [/하늘색|하늘빛|시안|cyan/, "#4fd7fc"],
    [/파[란랑]|푸른|청색|블루|blue/, "#3986f5"], [/보라|자주색|퍼플|purple|violet/, "#9556ed"],
    [/분홍|핑크|pink/, "#ff78ab"], [/갈색|브라운|brown/, "#af6e3f"],
    [/은색|회색|silver|gray|grey/, "#969cb1"], [/하얀|흰|화이트|백색|white/, "#ebe8f7"],
    [/검정|검은|까만|블랙|black/, "#35354a"]
  ];
  const library = {
    shroomcat:/버섯\s*고양|shroomcat/, frog:/개구리|우비|frog|raincoat/,
    sprout:/새싹|정령|sprout/, potion:/물약|포션|potion/
  };
  const movements = {
    guard:/방어|방패로|막[아는기고]|가드|block|guard|defend/,
    hit:/피격|맞[아는고기]|얻어맞|쓰러|맞은|hurt|knockback/,
    combo:/콤보|연속\s*베|연격|3\s*(?:단|타)|세\s*번|삼단|combo|triple/,
    attack:/공격|발사|던지|던져|뿜|쏘|쏴|휘드|휘두|휘둘|베[어기며]|내려찍|검술|attack|shoot|cast\b|slash|swing/,
    wave:/인사|손[을 ]*흔|안녕|wave|waving/, jump:/점프|도약|깡총|깡충|폴짝|통통|튀어|뛰어오|jump|hop|bounc/,
    run:/달리|달려|달린|달릴|뛰[는어고기며]|질주|돌진|대시|\brun|dash|sprint/,
    walk:/걷|걸어|걸음|보행|산책|walk/, float:/부유|둥둥|날아|나는|날기|떠다|공중|비행|fly|float|hover/,
    dance:/댄스|춤|danc/, idle:/대기|숨쉬|가만|호흡|idle/
  };
  function match(text, collection) {
    return Object.keys(collection).find(key => collection[key].test(text));
  }
  async function motion(key) {
    if (typeof DecompressionStream === "undefined")
      throw Error("이 동작을 열려면 최신 Chrome, Safari 또는 Firefox를 사용하세요.");
    const bytes = Uint8Array.from(atob(packedPoses[key]), char => char.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).json();
  }
  function tint(doc, keys, hex) {
    const base = hex.match(/\w\w/g).map(n => parseInt(n,16));
    [...keys].forEach((key,i) => {
      if (!Object.hasOwn(doc.palette,key)) return;
      const t = [-.4,0,.32,.67][i];
      const rgb = base.map((n,j) => Math.round(n*(1-Math.abs(t)) + Math.abs(t)*(t<0?[27,14,54][j]:255)));
      doc.palette[key] = "#" + rgb.map(v => v.toString(16).padStart(2,"0")).join("");
    });
  }
  function mirror(doc) {
    doc.frames.forEach(f => f.rows = f.rows.map(row => [...row].reverse().join("")));
  }
  function sample(doc,count) {
    const old = doc.frames;
    if (old.length === count) return;
    const ratio = old.length/count;
    doc.frames = Array.from({length:count},(_,i) => {
      const source = old[Math.round(i*(old.length-1)/Math.max(1,count-1))];
      return {ms:Math.max(20,Math.min(5000,Math.round(source.ms*ratio/10)*10)),rows:source.rows.slice()};
    });
  }
  // Reuse existing poses with an anticipatory crouch, takeoff, hang and landing.
  function move(doc,action) {
    if (doc.frames.length < 8) sample(doc,12);
    const height = doc.frames[0].rows.length;
    const lift = Math.min(128-height, Math.ceil(height*.37));
    const blank = ".".repeat(doc.frames[0].rows[0].length);
    doc.frames.forEach((frame,i) => {
      const t = i/doc.frames.length;
      const p = action==="float" ? .48+.44*Math.sin(2*Math.PI*t) :
        action==="dance" ? Math.abs(Math.sin(Math.PI*t*2))*.55 : Math.max(0,1-((t-.5)/.34)**2);
      const up = Math.round(p*lift);
      const body = frame.rows.slice();
      if ((action==="dance" || action==="jump") && p===0 && height>=8) {
        body.splice(Math.floor(height*.54),1);
        body.unshift(blank);
      }
      frame.rows = [...Array(lift-up).fill(blank),...body,...Array(up).fill(blank)];
    });
  }
  function resize(doc,w,h) {
    if (w<4 || h<4 || w>128 || h>128) throw Error("생성 크기는 가로와 세로를 각각 4~128px로 지정하세요.");
    for (const frame of doc.frames) {
      const rows = frame.rows, scale = Math.min(w/rows[0].length,h/rows.length);
      const dx = (w-rows[0].length*scale)/2, dy = (h-rows.length*scale)/2;
      frame.rows = Array.from({length:h},(_,y) => Array.from({length:w},(_,x) =>
        rows[Math.floor((y+.5-dy)/scale)]?.[Math.floor((x+.5-dx)/scale)] || ".").join(""));
    }
  }
  // Unite two independently timed loops on a single palette, reserving
  // existing symbols so later palette edits keep their original meaning.
  function hearts(count) {
    const frames = Array.from({length:count},(_,i)=>{
      const grid = Array.from({length:42},() => Array(44).fill("."));
      for (let n=0;n<4;n++) {
        const u=(i/count+n/4)%1;
        const x=(n%2?36:2)+Math.round(2*Math.sin(6.28*u));
        const y=30-Math.round(u*29);
        const shape=u>.8 || u<.12 ? ["h.h","hhh",".h."] : [".h.h.","hwhhh","hhhhh",".rrr.","..r.."];
        shape.forEach((row,v)=>[...row].forEach((c,k)=>{if(c!==".")grid[y+v][x+k]=c;}));
      }
      return {ms:90,rows:grid.map(row=>row.join(""))};
    });
    return {palette:{w:"#ffedef",h:"#ff618d",r:"#b63465"},frames};
  }
  function combine(doc,effect,side) {
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const ink = {};
    for (const [symbol,hex] of Object.entries(effect.palette)) {
      const key = Object.keys(doc.palette).find(k => doc.palette[k]===hex)
          || [...alphabet].find(k => !Object.hasOwn(doc.palette,k));
      if (!key) throw Error("효과에 쓸 색이 부족해요. 더 작은 팔레트로 시도해 주세요.");
      doc.palette[key] = hex;
      ink[symbol] = key;
    }
    const a = doc.frames[0].rows, b = effect.frames[0].rows;
    const w = Math.max(a[0].length,b[0].length,side ? a[0].length+b[0].length-4 : 0);
    const h = Math.max(a.length,b.length);
    if (w>128 || h>128) throw Error("두 그림을 합치면 128px을 넘어요. 크기를 줄여 주세요.");
    doc.frames.forEach((f,i) => {
      const rows = Array.from({length:h},()=>Array(w).fill("."));
      const stamp = (layer,dx,colors) => layer.forEach((row,y)=> {
        [...row].forEach((ch,x)=>{ if (ch!==".") rows[h-layer.length+y][x+dx] = colors ? colors[ch] : ch; });
      });
      // Delay emitted particles until the character has completed its windup.
      const striking = side && doc.name.endsWith("-attack");
      const phase = i/doc.frames.length;
      const effectTime = striking ? (phase-.46)/.54 : phase;
      const fx = effect.frames[Math.floor(effectTime*effect.frames.length)]?.rows || [];
      stamp(fx,side ? w-b[0].length : Math.floor((w-b[0].length)/2),ink);
      stamp(f.rows,side ? 0 : Math.floor((w-a[0].length)/2));
      f.rows = rows.map(row => row.join(""));
    });
  }
  function timing(doc,text,count,fast) {
    const duration = text.match(/(\d+(?:\.\d+)?)\s*(밀리초|ms|초|seconds?|sec\b|s\b)/);
    const speed = text.replace(/\d+\s*x\s*\d+/g,"").match(/(\d+(?:\.\d+)?)\s*(?:배|x\b)/);
    let rate = speed ? +speed[1] : /천천|느리|슬로|slow/.test(text) ? .6 :
      /빠르|빨리|빠른|고속|fast|quick/.test(text) ? 1.55 : fast ? 1.65 : 1;
    if (rate<=0 || !Number.isFinite(rate)) throw Error("재생 배속은 0보다 큰 값으로 지정하세요.");
    const sum = doc.frames.reduce((a,f)=>a+f.ms,0);
    const total = duration ? +duration[1]*(/ms|밀리/.test(duration[2]) ? 1 : 1000) : sum/rate;
    if (count) sample(doc,count);
    let remain = Math.round(total/10);
    if (remain<2*doc.frames.length || remain>500*doc.frames.length)
      throw Error("프레임당 20~5000ms가 되도록 시간이나 프레임 수를 조절하세요.");
    let weight = doc.frames.reduce((a,f)=>a+f.ms,0);
    doc.frames.forEach((f,i) => {
      const n = doc.frames.length-1-i;
      const units = Math.max(2,remain-500*n,Math.min(500,remain-2*n,Math.round(remain*f.ms/weight)));
      weight -= f.ms;
      f.ms = units*10;
      remain -= units;
    });
  }
  async function generate(prompt,current) {
    const text = prompt.normalize("NFKC").trim().toLowerCase();
    if (!text) throw Error("캐릭터와 움직임을 적어 주세요.");
    const n = text.match(/(\d+)\s*(?:프레임|장|frames?\b)/);
    const count = n ? +n[1] : 0;
    if (n && (count<1 || count>128)) throw Error("프레임은 1~128장으로 지정해 주세요.");
    const poses = count>=4 && count<=32 ? count : 12;
    const size = text.match(/(\d+)\s*[x×*]\s*(\d+)/);
    const direction = text.match(/왼쪽|왼편|좌측|오른쪽|오른편|우측|left|right/)?.[0];
    const color = text.match(/#[a-f0-9]{6}\b/)?.[0] || colors.find(([re])=>re.test(text))?.[1];
    const knight = /기사|용사|검사|검객|전사|knight|warrior|swordsman/.test(text);
    const goblin = /도깨비|고블린|오크|몬스터|괴물|goblin|monster|orc\b/.test(text);
    const previous = /현재|지금|(?:^|\s)이\s*(?:캐릭터|그림|스프라이트)|그대로|current|this sprite/.test(text);
    const special = match(text,library), animal = match(text,actors), hero = match(text,heroes);
    let effect = match(text,spells);
    const item = match(text,items);
    const action = match(text,movements);
    const baseAction = ["walk","run","jump","wave","float"].includes(action) ? action : "idle";
    let doc, ramp = "abcd", left = false, run = false, addMotion = false;
    if (previous && current) {
      doc = structuredClone(current);
      if (!doc.frames.some(f=>f.rows.some(row=>/[^.]/.test(row))))
        throw Error("현재 그림이 비어 있어요. 먼저 캐릭터를 그리거나 이름을 입력하세요.");
      ramp = "abcd".split("").every(k=>Object.hasOwn(doc.palette,k)) ?
        "abcd" : Object.keys(doc.palette).slice(0,4).join("");
      addMotion = true;
    } else if (knight || goblin || (action==="combo" && !animal && !hero)) {
      const foe = !knight && goblin;
      ramp = foe ? "GHNS" : "abcd";
      left = foe;
      if (knight && goblin && (action==="combo" || action==="attack" || action==="hit" || !action) && (!effect || effect==="slash")) {
        doc = await motion("duel");
        effect = undefined;
      } else if (action==="guard" || effect==="fireball") {
        doc = drawBattle(foe ? "goblin" : "knight",action==="guard" ? "guard" : "fireball",
                         samples[1],await motion("goblin-hit"));
        effect = undefined;
      } else if (foe) {
        doc = await motion("goblin-hit");
        if (action!=="hit" && action!=="combo" && !/기절|피해|리액션/.test(text)) {
          doc.frames = doc.frames.slice(0,10);
          doc.name = "goblin";
          addMotion = true;
        }
      } else if (action==="combo") {
        doc = await motion("knight-combo");
      } else if (action==="attack" || effect==="slash" || /칼|검/.test(text) && !action) {
        doc = await motion("knight-slash");
        if (effect==="slash") effect = undefined;
      } else {
        doc = structuredClone(samples[1]);
        addMotion = true;
        run = action==="run";
      }
    } else if (special) {
      ramp = {shroomcat:"bdro",frog:"oayh",sprout:"usml",potion:"npvm"}[special];
      doc = special==="frog" ? await motion("puddle") : structuredClone(samples[special==="shroomcat"?0:special==="sprout"?2:3]);
      addMotion = true;
      run = action==="run";
      if (special==="potion" && effect==="sparkle") effect = undefined;
    } else if (hero && (hero!=="human" || !animal)) {
      const strike = action==="attack" || ["fireball","lightning","slash","explosion"].includes(effect);
      doc = drawHero(hero,strike ? "attack" : baseAction,poses);
    } else if (animal) {
      doc = drawActor(animal,action==="attack" && !effect ? "jump" : baseAction,poses);
      if (action==="attack" && !effect) effect = "slash";
    } else if (item && !(effect && /불꽃|화염|검기|칼날/.test(text))) {
      doc = drawItem(item,baseAction,poses);
    } else if (effect) {
      doc = drawSpell(effect,poses);
      effect = undefined;
    } else if (action==="attack" || action==="guard") {
      doc = action==="guard" ? drawBattle("knight","guard",samples[1],null) : await motion("knight-slash");
    } else {
      throw Error("소재를 알아보지 못했어요. 예시에서 비슷한 문장을 고른 뒤 색이나 동작을 바꿔 보세요.");
    }
    if ((animal || hero) && item==="heart" && !effect) effect="heart";
    if (color) tint(doc,ramp,color);
    if (action==="dance" || (addMotion && ["jump","float"].includes(action))) move(doc,action);
    if (effect) {
      const side = !["rain","snow","sparkle","heal","magic","heart"].includes(effect);
      if (left && side) mirror(doc);
      combine(doc,effect==="heart" ? hearts(poses) : drawSpell(effect,poses),side);
      doc.name = doc.name.replace(/-idle$/,"").slice(0,36)+"-"+effect;
      if (left && side) mirror(doc);
    }
    if (direction && left !== /왼|좌측|left/.test(direction)) mirror(doc);
    if (size) resize(doc,+size[1],+size[2]);
    if (action==="dance") doc.name=doc.name.replace(/-idle$/,"").slice(0,41)+"-dance";
    timing(doc,text,count,run);
    return doc;
  }
  return {generate};
})();
