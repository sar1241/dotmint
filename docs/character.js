// Native 40 × 44 sprites. Stamps share anatomical landmarks, not a flattened
// base image. A dot lets a lower layer show through. The soles sit on row 41.
const characterMaker = (() => {
  // Five-tone ramps bend hue towards the warm key light and the violet shade.
  const tones = {
    mint:   "184053 146971 20baa0 6beaca c7ffe3",
    teal:   "162942 125069 168895 51ced2 a6fcf4",
    green:  "19354a 18634c 30a758 82de69 daff8d",
    moss:   "2b2c41 435535 728542 aac658 fbf598",
    blue:   "24214a 2a3c86 366bd5 65b2f7 b0e9ff",
    sky:    "262d60 305fa0 4ba4dc 91e0fa e0faff",
    navy:   "191934 252b55 354780 526cb3 93a6db",
    purple: "291a46 462469 733daf a168dd e4adff",
    lilac:  "342550 63428a 9474c9 c6a6ff fee0ff",
    pink:   "502446 9c356a dc5b98 ff9bbf ffddd7",
    red:    "471c36 851f39 ce3142 f95c4d ffad70",
    orange: "68213b b83a29 f46a1f ffa835 ffe689",
    gold:   "63293b ad592a e69a2c ffd358 fff5b3",
    brown:  "351d31 5d3040 99513a d68851 ffcb86",
    black:  "121222 1b1c30 2b2b44 484867 7c7e96",
    white:  "443960 776c93 b2b2cf e1e8f8 fffdf0",
    silver: "343052 595e85 859abc c0d9e9 f1fff8",
    sand:   "62404a 9d6052 c78e63 ecc385 fff1bd"
  };
  const colors = [
    ["mint", /민트|박하|mint/], ["teal", /청록|옥색|청록색|비취|teal|turquoise/],
    ["moss", /올리브|이끼|olive|moss/], ["green", /초록|녹색|연두|에메랄드|초록빛|green|emerald/],
    ["sky", /하늘색|하늘빛|물색|sky blue|light blue|cyan/],
    ["navy", /남색|감색|군청|짙은 파랑|네이비|navy|dark blue/],
    ["blue", /파란|파랑|푸른|청색|청발|블루|blue/],
    ["lilac", /라벤더|연보라|라일락|lilac|lavender/],
    ["purple", /보라|자색|바이올렛|퍼플|violet|purple/],
    ["pink", /분홍|핑크|장밋빛|pink|rose/], ["orange", /주황|오렌지|귤색|orange/],
    ["red", /빨간|빨강|붉은|빨갛|적색|적발|진홍|레드|\bred\b|crimson|scarlet/],
    ["gold", /황금|금빛|금색|금발|노란|노랑|골드|gold|yellow|blond/],
    ["sand", /모래색|베이지|사막색|beige|sand/], ["brown", /갈색|갈발|밤색|고동색|brown|chestnut/],
    ["silver", /은색|은빛|은발|실버|silver|grey|gray/],
    ["white", /하얀|하양|흰|백색|백발|화이트|white/],
    ["black", /검은|검정|검은색|흑색|흑발|까만|블랙|black/]
  ];
  const features = [
    ["hair", /머리카락|머리|헤어|장발|단발|포니테일|땋은|곱슬|hair|braid|ponytail|locks/],
    ["eyes", /눈동자|눈(?!썹)|홍채|eye|iris/], ["skin", /피부|안색|skin|complexion/],
    ["scarf", /목도리|스카프|머플러|두건|넥타이|scarf|muffler|kerchief/],
    ["cape", /망토|케이프|외투|cape|cloak/], ["hood", /후드|후디|hood/],
    ["helm", /투구|헬멧|왕관|모자|helmet|helm|crown|\bhat/],
    ["armor", /갑옷|갑주|아머|장갑판|armou?r|plate/],
    ["coat", /의상|옷|로브|드레스|코트|셔츠|재킷|치마|한복|robe|dress|clothes|shirt|tunic|coat|jacket/],
    ["fur", /귀(?!여)|꼬리|털|깃털|\bear|tail|fur|여우|고양이|늑대|토끼|fox|wolf|rabbit|\bcat/],
    ["shell", /로봇|기계인|안드로이드|사이보그|robot|android|cyborg|mecha/],
    ["horn", /뿔|horn/]
  ];
  // Consume a swatch at the part it modifies. Split compounds such as
  // 은발 before looking for the color of an adjacent cape or hat.
  function swatches(text) {
    const result={};
    let pending;
    const words=colors.concat(features);
    const pattern=new RegExp(words.map(([,re])=>"("+re.source+")").join("|"),"gu");
    for(const match of text.matchAll(pattern)) {
      const i=match.slice(1).findIndex(Boolean);
      const kind=words[i][0];
      if(i<colors.length) {
        pending=kind;
        if(/발$|^blond/.test(match[0])) {
          result.hair=kind;
          pending=undefined;
        }
      } else if(pending) {
        result[kind]=pending;
        pending=undefined;
      }
    }
    if(pending) result.coat=pending;
    return result;
  }
  function create(prompt,variant=0) {
    const text=String(prompt||"").normalize("NFKC").toLowerCase().trim().slice(0,500);
    const v=Number.isSafeInteger(variant)?Math.abs(variant)%65536:0;
    let hash=7;
    for(const ch of text) hash=(Math.imul(hash,31)+ch.codePointAt(0))>>>0;
    const pick=(choices,n=0)=>choices[((hash>>>(n%28))+v)%choices.length];
    const color=swatches(text);
    const take=v%3;
    const robot=/로봇|안드로이드|기계인|사이보그|robot|android|cyborg|mecha/.test(text);
    const animal=/여우|구미호|고양이|냥이|늑대|토끼|fox|wolf|\bcat|feline|bunny|rabbit|kitsune/.test(text);
    const muzzle=animal && (/수인|동물 얼굴|beastfolk|anthro/.test(text) ||
      !/귀(?!여)|\bear|머리|hair/.test(text) && !color.hair);
    const archer=/궁수|사냥꾼|archer|hunter|ranger/.test(text);
    const pirate=/해적|선장|pirate|captain/.test(text);
    const goggles=/고글|기공사|발명가|goggles|inventor|engineer/.test(text);
    const beard=/턱수염|수염|드워프|beard|dwarf/.test(text);
    const glasses=/안경|glasses|spectacles/.test(text);
    const curl=/곱슬|웨이브|curly|wavy/.test(text);
    const moon=/달빛|초승달|moon|lunar/.test(text);
    const rabbit=/토끼|rabbit|bunny/.test(text);
    const cat=/고양이|냥이|\bcat|feline/.test(text);
    const horns=/뿔|악마|용족|드래곤|horn|demon|dragon/.test(text);
    const elf=/엘프|요정|뾰족한 귀|\belf|elven|fairy/.test(text);
    const cloak=/망토|케이프|cape|cloak/.test(text);
    const mage=/마법|마녀|마술|마도|술사|wizard|witch|mage|sorcer|warlock/.test(text);
    const desert=/사막|모래|desert|dune/.test(text);
    const thief=/도적|도둑|닌자|암살|자객|rogue|thief|assassin|ninja/.test(text);
    const armor=/갑옷|갑주|아머|기사|전사|검사|병사|knight|soldier|warrior|armou?r|paladin/.test(text);
    const helm=/투구|헬멧|helm/.test(text);
    const hood=/후드|후디|hood/.test(text) || (thief && !color.hair && !helm && !robot);
    const scarf=/목도리|스카프|머플러|scarf|muffler/.test(text);
    const tallHat=/고깔|챙모자|마녀|wizard hat|witch|pointed hat/.test(text);
    const crown=/왕관|공주|여왕|왕자|crown|queen|princess/.test(text);
    const robe=mage || /치마|드레스|로브|dress|robe/.test(text);
    const hairStyle=curl?"curls":/포니테일|묶은|ponytail/.test(text)?"pony":
      /땋|브레이드|braid/.test(text)?"braid":
      /장발|긴 ?머리|long[- ]?hair/.test(text)?"long":
      /단발|짧은|short[- ]?hair|bob/.test(text)?"bob":
      /뾰족|가시|spik/.test(text)?"spikes":
      /민머리|대머리|bald/.test(text)?"bald":
      mage?"long":animal?["spikes","braid","pony","bob"][v%4]:pick(["bob","spikes","pony","braid"],9);
    const hair=color.hair || (mage?"silver":pick(["brown","black","gold","red","silver","navy","pink","teal"]));
    const cloth=color.coat || color.hood || (thief?"navy":mage?["purple","blue","teal"][take]:armor?"red":archer?"green":animal?["navy","teal","purple","blue"][v%4]:
      pick(["navy","green","teal","purple","blue","moss"],3));
    const trim=color.scarf || (desert?"red":color.cape) || (mage?"sky":thief?"teal":
      pick(["orange","red","gold","mint","pink"],6));
    const metal=color.armor || color.shell || ((armor || robot) && color.coat) || (desert?"gold":"silver");
    const eyes=color.eyes || (robot?"sky":cat?"green":mage?"sky":animal?["gold","teal","mint","blue"][v%4]:pick(["teal","green","blue","gold","red"],2));
    const base=color.skin==="black"?"deep":color.skin==="white"?"fair":color.skin==="brown"?"tan":/짙은 피부|검은 피부|다크 스킨|흑인|dark skin|dark[- ]skinned/.test(text)?"deep":
      /갈색 피부|구릿빛|황갈색|태닝|갈색빛 피부|tan(ned)?\b|brown skin/.test(text)||desert?"tan":
      /창백|새하얀|백옥|하얀 피부|흰 피부|pale|fair skin/.test(text)||mage?"fair":
      pick(["peach","peach","tan","fair"],13);
    const flesh={
      deep:"402035 76343b a04a3e ce7554 f1aa72",
      tan:"58233b a1493c d87147 f2a065 ffcd89",
      peach:"6a2e40 b65346 ed8764 ffbc82 ffdfa6",
      fair:"7c3d57 c57068 f49e7c ffce9e ffe8bf"
    };
    const palette={k:"#191528",v:"#33213b",X:"#161127",W:"#fffbea",K:"#ff7a62",
      L:"#412038",M:"#773630",N:"#b56235",O:"#efac60",P:"#ffdda4",
      y:"#a54b27",Y:"#f0a42c",z:"#ffe268",Z:"#ffffc0"};
    function ramp(keys,name) {
      const values=(tones[name]||name).split(" ");
      [...keys].forEach((k,i)=>palette[k]="#"+values[i]);
    }
    ramp("abcde",hair);
    ramp("fghij",cloth);
    ramp("lmnop",trim);
    ramp("qrstu",metal);
    ramp("ABCDE",eyes);
    ramp("FGHIJ",color.skin && !["black","white","brown"].includes(color.skin)?color.skin:flesh[base]);
    ramp("QRSTU",color.hood || color.helm || (hood?cloth:desert?"red":metal));
    ramp("Vwx01",color.cape || color.coat || (armor?"red":cloth));
    ramp("23456",color.fur || (hood?(color.hood||cloth):muzzle&&!color.hair?(rabbit?"white":cat?"black":/늑대|wolf/.test(text)?"silver":"orange"):hair));
    tones[color.horn||"sand"].split(" ").slice(2).forEach((x,i)=>palette[7+i]="#"+x);

    const grid=Array.from({length:44},()=>Array(40).fill("."));
    function stamp(x,y,rows) {
      rows.forEach((row,j)=>{
        for(let i=0;i<row.length;i++) if(row[i]!==".") grid[y+j][x+i]=row[i];
      });
    }
    // Draw straps, capes and rear silhouette before the legs. A forked tail
    // and stepped highlights preserve the direction of the cloth at 1×.
    if(take===1 && (cloak || mage || armor || hood)) stamp(2,24,[
      ".............VVVwwwxx", "..........Vwx01xxxwww", "........Vx01xxwwwww",
      ".....VVx01xxwwwwVVV", "...Vwx00xxwwwVVVVVV", "..Vx00xxwVVVVVwV",
      ".Vx0xxwVVVwx0xxwVV", "Vx0xwV..Vw01xxwww", "VxwV...Vx0xwwwwww",
      "VV....Vx0xwwwwww", ".....Vx0xwwVVVVV", ".....VxwwV"
    ]);
    else if(cloak || mage || armor || hood) stamp(6,23,[
      "........VwwwxxxVVV",
      "......Vwx0xxwwwwwwVV",
      ".....Vx0xxwwwVVVVwwV",
      "....Vx0xxwwVVVVVVVwV",
      "...Vx0xxwwVVVVVVVVwV",
      "..Vx0xwwVVVVVVVVVVwV",
      ".Vx0xxwVVVVVVVVVVVwV",
      ".V0xxwVVVVVVVVVVVVwV",
      "V0xxwwVVVVVVVVVVVVwV",
      "VxxwwVVVVVVVVVVVVVwV",
      "VxwVwxxwVVVVVVVVVwwV",
      "VwVwx0xxwVVVVVVVwwV",
      "VV.V0xxwVVwwVVVwwV",
      "....VxwV..VwwwV",
      ".....VV"
    ]);
    if(animal && !rabbit && !/꼬리 없|no tail|without a tail/.test(text)) {
      if(cat) stamp(4,26,[
        "..kk", ".k65k", "k54k", "k43k", "k43k", ".k43k",
        ".k43kk", "..k433kk", "...k3443kkkk", "....k2333333k", ".....kkkkkkkk"
      ]);
      else stamp(3,28,[
        "WWWWkk", "WJJW6655kk", ".WJPH65444kk", ".PJPIH544334k", "..HIIH4433344k",
        "...H4444333444k", "....3344333344k", ".....333322224k", ".......222222k"
      ]);
    }
    if(archer) stamp(5,15,[
      "nmk..nm", "nnm..knm", ".nmk.knm", ".knmk.kk", "..kNk..kN", "...kNk..kN",
      "....kNk..kN", "....kNNkNNk", "....kNOOOOk", "....kLNMMLk", ".....kLNMMLk",
      ".....kLNNMMk", "......kLNMMLk", "......kLNMMLk", ".......kLLLkk"
    ]);
    if(scarf && take===1) stamp(2,18,[
      "on", "poonn", ".ppoonnn", ".ooooonnnn", "..nnnnnnooonn",
      "...mmmmnnopoonnn", "....lllmnnnooonnn", "......llmmnnnnoonn",
      "..........lmmoonn", "............lmmn"
    ]);
    else if(scarf) stamp(2,20,[
      "......nnnn", "...nnoopponnk", "..noppnnnnmonnk", ".nopnnmmllmmnnnnk",
      "nonnmmllkkllmmnnnn", "nnmmllkk..kllmmmmm", "nmlkk......klmmll",
      "llk.....kmmnnnmll", "......knoopponml", ".....knnnnnmmlk", "....knmmllkk", "....kllk"
    ]);
    if(!robot && !helm && !hood) {
      if(hairStyle==="long") stamp(11,14,[
        "...bcddddcbb", "..bcddcccbba", ".bccdcccbbba", ".bcdcccbbbaa", ".bcccccbbaa",
        ".bccbcbbbaa", "bccbbcbbbaa", "bccbccbbba", "bcbccbbbaa", "bbcccbbba",
        "bccdcbbba", "bccdcbba", "bcdcbbba", "bccbbba", "bcbaba", "bba.a", "a"
      ]);
      if(hairStyle==="pony") stamp(5,9,[
        "....ccccc..yY", "..cdddeedcyzy", ".cdeeccdccyY", ".cdccddcccca",
        "cdccbbccbaaa", "cccbbaaaa", "bccba", "bccba", "bbccba", ".bbccba",
        "..bbccba", "...bcbba", "....bbba", "....aba", "....aa"
      ]);
      if(hairStyle==="braid") stamp(10,16,[
        ".abccba", "abddccb", "abcddba", ".abbba", "abcdca", "acdeca", ".abcbba",
        "..abcda", "..addca", ".abbca", ".accba", ".abcbba", "..kYYk", "..abda", "..bcca", ".abca", ".aa"
      ]);
    }

    // Staggered boots and a negative gap between the feet.
    stamp(13,32,[
      "..kggggggfffffggggk", "..kfgghhgffkffgggfk", "..kffggggfkkkffggfk",
      "..kfffffkk..kfffffk", ".kLNNMMMk...kMNNMMk", ".kMOOONMk...kLNNMMk",
      ".kMLLLLMk...kMLLLMk", ".kLMMNNMkk..kLMMNNMkk",
      "kLMMNOOOONk.kLLMNOONNk", "kkkkkkkkkkk.kkkkkkkkkk"
    ]);
    if(armor || robot) stamp(14,35,[
      ".kqsttsrk..kqstsrqk",".kqrsstrk..kqrssrqk",".kqrrsrqk..kqrsrrqk",
      ".kqrsrqkk..kqrqrqkk", "kqrstuusrk.kqrssttsrk", "kqqqrrrrqk.kqqqqrrrqk"
    ]);
    if(robe) stamp(11,31,[
      "....fgggggggggghhgf", "...fghhgfggggfghhgf", "...fghggfggggfghhhgf",
      "..fghggfggghhgfghhgf", "..fgggfghhhiihgfghhgf", ".fgggfghhiihhhgfghhgf",
      ".fggfghhhhyYyhhgfghhgf", "fggfgghhyYzZYyhhgfgghf",
      "fgfkkfhyYykyYyhgfkkff", "ff....ffkk.kkfff"
    ]);

    // Far arm and glove deliberately stay separated from the coat.
    stamp(26,25,[
      "kffkk", "kghhgk", "kfghgk", "kffggfk", ".kfffgk",
      ".kLLMLk", ".kMMNNk", ".kLNNMk", "..kLLk"
    ]);
    stamp(15,23,[
      "...kfffffffk", "..fghhhiiihgf", ".fghhiijjihhgk", ".fgghhiiPhhhgk",
      ".fggghhPPhhhgf", ".fgggNPgghhhgf", ".fggONggghhhgf", ".fgONgggghhhgf",
      ".fNNggggghhhgf", ".fMMMMMyYYLMMk", ".fLLLMMYzYLLLk", "kfghhgggfgggggk",
      "fgggggff.fggfff"
    ]);
    if(armor||robot) stamp(15,24,[
      "kqqrsssttssrqk", "kqrrsstuuttsrqk", "kqsrsstuuttsrqk", "kqrrsssttssrqk",
      "kqqrrsssYssrqk", ".kqrrsrYzYrrqk", ".kqrrqqqYqqrqk", ".kqrrsssrssrqk",
      ".kqqqqqqqqqqqk", "kqrrsrqyYyqsrqk", "kqsrqkkkYkkqsrk"
    ]);
    if(mage) stamp(18,25,[
      "yYygghhhhyYy", "gyYygghhyYyg", "fgyYygghYyg", "fggyYyYYygf", "fgggyZzyggf",
      "fghhyYyhhgf","fghhhYhhhgf"
    ]);
    stamp(11,25,[
      "..kkkkkk", ".kghhiihk", ".kghhhhgk", ".kfghggfk", ".kfgfgfk",
      "kLMMNNMk", "kLNOONMk", "kLMNNLMk", "kLLMMMLk", ".kLLLLk"
    ]);
    if(armor || robot) {
      stamp(10,24,[
        "...kkkkkk", "..kqsttuuk", ".kqstuuttsk", "kqrssttsrqk",
        "kqqrrssrqqk", ".kqqqrrqqk", "..kqqqqkk", "..krsstk", "..kqrrrk", "..kqqrqk"
      ]);
      stamp(28,24,[
        "kkkkk","kttsrk","kstrrqk","krrqrqk","kqqqqqk","kqrrqk","kqsrqk","kqrrqk","kqqqk"
      ]);
    }

    // Working clothes are built from different cuffs, buckles and shoulder
    // silhouettes. The hands stay readable against the moving back layer.
    if(robe && !armor) {
      stamp(10,25,[
        "....hhi","...hjjiih","..hijhiigg","..hihhhggf",".hihhgggff",
        "fhyzzYyff","fYykkkyYk","fkHIIIHk",".kGHHHk","..kGGk"
      ]);
      stamp(28,27,["fhiik","fghhk","gyzyYk","fykkkY","kHIIHk",".kGGk"]);
    } else if(!robot && !armor) {
      stamp(12,27,[".gihhgk",".ghhggk","kYzYyyk","kLMLMLk","kNONNk",".MNMk"]);
      stamp(29,29,["kyYyk","kLMNk","kMNNk","kLMk"]);
      if(!thief) {
        stamp(15,34,["hhggffk..ffghigk","hggffk....ffghik","ggffk......ffggk"]);
        stamp(15,36,["ONNNM","NyYyM","LLyLL"]);
        stamp(19,30,["..Nk","NNk","kk","Yy"]);
      } else {
        stamp(18,27,["...fgggNOk","..ffggNOk",".ffggNOk",".fgNNLk","gNNLk"]);
        stamp(14,36,[".kffgghk", ".kggfhik", ".kfgffgk", ".kfgggggk", "kfghhhhhh"]);
        stamp(26,36,["kfgghk", "kfgfgk", "kfffgk", "kffgggk", "kfggghhh"]);
      }
    }
    if(hood) stamp(9,6,[
      "..........QQQQQQQ", ".......QQQRRRSSSSQQ", ".....QQRRSSSTTTTSSSQQ", "....QRSSTTTTTTTSSSSSSQ",
      "...QRSSSSSSTTTSSRSSSSSQ", "..QRSSTTTTTSSSRRRRSSSSSQ", "..QRSSTTTSSRRRRQQQQQRRSSQ",
      ".QRSSTTSSSRRRQQQQQQQQRRSSQ", ".QRSSSSSSRRQQQQQQQQQQQRRRQ",
      ".QRSSSSRRQQQQQQQQQQQQQQRRQ", ".QRRSSRRQQQQQQQQQQQQQQQRQQ",
      ".QQRSSRQkkQQQQQQQQQQQQQQRQ", "QQQRRSSRQkkQQQQQQQQQQQQQRQ",
      "QRRQRRRSRQkkQQQQQQQQQQQRQQ", "QRSSRRRRSRQkkQQQQQQQQQQRQ",
      ".QRRSSRRRSRQkQQQQQQQQQRQQ", "..QRRQRRRRSRQQQQQQQQQRRQ",
      "...QQQRQRRSSRQkkkkkkQRQ", "......QQQQRRSSSSSSSSRQ","..........QQQRRQQQQQQ"
    ]);
    if(!robot) {
      stamp(15,10,[
        "....GGGGGGGGG", "..GGHHHHHHHHHHG", ".GHHIIIIIIIIIIIG", ".GHHIIIIIIIIIIIIG",
        "GGHIIIIIIIIIIIIIG", "GHHIIIIJJJJJJJJJH", "GHHIIIIJJJJJJJJJH", "GHHIIIIJJJJJJJJJH",
        "GGHIIIIJJJJJJJJJH", "GGHHIIIJJJJJJJJJH", ".GGHKKIIIIIJIJIKH", "..GHHIIIIIIIIIIH",
        "....GHHIIIIIIIH", "......GHHHHHHG"
      ]);
      if(elf) stamp(8,15,[
        "IJk", ".IIJJkk", "..GHIIJJJk", "...GHHHHIIk", ".....GGHIIk", ".......GGk"
      ]);
      else stamp(14,17,["GIIH","GHJG","GHHG",".FGH"]);
      if(muzzle) {
        stamp(14,10,[
          "..334455555544", ".33445555455544", ".344555454455544", "34455444544555444",
          "33444334554334444", "333344455554445544","233344555555445554",
          "233346655556645554","233446666666666664","23346WW666WWWWWWWWk",
          ".3446WWWWWWWWWWWkkk", "..336WWWWWWWWWWWkk", "....66WWWWWWWWWW", ".....666666666"
        ]);
      }
      if(armor && !color.eyes) stamp(20,15,[
        "kkk.....kkk", ".kkk...kkk", ".kWk....kWk", ".kDk....kDk", ".kkk....kkk"
      ]);
      else if(pick([0,1,2],4)===2 && !animal && !mage) stamp(20,15,[
        ".kkk....kkk", ".kWk....kWk", ".kBk....kBk", ".kCk....kCk", ".kDk....kDk"
      ]);
      else stamp(20,15,[
        "kkkkk...kkkk", ".kWkk...kWkk", ".kABk...kABk", ".kBCk...kBCk", ".kDDk...kDDk"
      ]);
      if(!thief && !hood && !armor) {
        if(/분노|화난|사나운|angry|stern/.test(text)) stamp(20,14,["kk........kk", ".kkk....kkk"]);
        else if(/웃는|웃음|웃고|미소|smil|happy/.test(text)) stamp(25,20,["F..F",".FF"]);
        else if(elf || mage) stamp(20,15,["kkkkk...kkkk",".kWkk...kWkk",".kBCk...kBCk",".kDEk...kDEk",".kGGk...kGGk"]);
      }
      if(muzzle) stamp(26,19,["kkk", ".k", ".kk"]);
      else if(!/웃는|웃음|웃고|미소|smil|happy/.test(text)) stamp(26,18,[".H","..", "FF"]);
      if(thief || desert || /마스크|복면|mask/.test(text)) stamp(17,20,[
        "kkffffggggggggk",".kffgggghhhggfk","..kfffggggggfk","....kfffffffk"
      ]);
    }
    if(!robot && !helm && !hood && hairStyle!=="bald" && (!muzzle || color.hair)) {
      // Backlit layers under two large light-catching tufts.
      stamp(11,7,[
        ".......bbbbbbbbb",
        ".....bccddddcccccb",
        "...bcdddeedddddcccb",
        "..bcdeeeeddddddddcccb",
        ".bcdeeddddcddccdddcccb",
        ".bccddcccdcccbbccddccb",
        "bcccccbcccbcbabbbbcccbb",
        "bccbcbbbcbaba..aba.bccb",
        "bcbbbbabba.a....a...ab",
        "bcbbba..a",
        "bcbaba..a",
        "bba.ab",
        "ba..ab",
        "a...a"
      ]);
      if(hairStyle==="curls") {
        const curlLock=["..ccc..", ".cdddc.", "cdeedcc", "cddccbc", "bccbcbc", ".bcbba.", "..baa.."];
        for(const [x,y] of [[10,15],[8,10],[10,6],[14,4],[19,5],[24,5],[28,8],[16,9],[21,8]])
          stamp(x,y,curlLock);
      } else if(hairStyle==="spikes") {
        stamp(9,4,[
          "..............cc",
          "......b..bc..cdc....dc",
          "......bc.cdcdec...cdec",
          "...b..bcddeeedccccddcc",
          "...bc.bcddeedccdddddcc",
          "....ccdddddcccccccccbb",
          "..bbccddccccbbbccccccb",
          "...bcccccbbb"
        ]);
      } else if(hairStyle==="bob") {
        stamp(11,15,["ccbbaba","ccbaba","bcbaa","bcba","bccba","bccba","abcca",".aba"]);
      } else if(hairStyle==="long") {
        stamp(12,9,[
          "........ccddddcc", "......ccddeeedddb", ".....ccdeeeddccbb", "....ccddeedccbb",
          "...ccdddccbbba", "...cdddccba", "..ccdcbba", "..cccbba", "..cccca", "..bcddca",
          "..bccdca", "...bccca", "...bbcca", "....bcbc", "....abca", ".....aba", ".....aa"
        ]);
      }
      if(v%2 || hairStyle==="braid") stamp(12,12,[".kk", "kYzk", ".kyYk", "..kk"]);
      // One long fringe stops short of the near eye. A reflected edge on
      // the lower lock separates it from the scarf when both colors match.
      stamp(13,11,["..dccddc","ccddcccb","ccdccbba","ccbbcbba","cbbbcba","bbabcb","ba.bcb","a..abb","....ab"]);
      if(animal || archer) stamp(13,13,[".abb","kyYzk","kyYyk",".abk"]);
    }
    if(beard && !robot && !muzzle) {
      stamp(17,19,["ba.............b","bba...bbcccb..bb","bbbabbbcddcbbbbb","bcbbbbbaaaabbccb",
        "abccccbbaabbcca",".abcdccbbbccba","..abcccccccba","...aabcccbaa",".....abcba","......aba"]);

    }
    if(hood) {
      stamp(13,10,[
        "....SSTTTTTSSSSS", "...SSTTSSSSSRRSSSS", "..SSTSSRRQQQQRRSSTSQ",
        ".SRSSRQk....kkQRRSSSQ", "SSSRQk........kkQQRSSQ",
        "SSSRQk............kRSQ", "SSSRQk............kRQ", "SSSRQk............kRQ",
        "SSSRQk............kRQ", "RSSRQk............kRQ", "RRSRQk............kQ",
        "QRRSSQk..........kQ", "QRRRSSQk.......kkQ"
      ]);
      if(color.hair) stamp(19,12,[".bddccb","bcccbba","bba.aa","a"]);
    }
    if(robot) {
      stamp(12,8,[
        "....qrrssttttssrq", "...qsssttuuttttssrq","..qrttuttttttttttsrq",
        ".qrtttsssssssstutttsq", "qrsssqrrrrrrrsstttssrq", "qrsrqkkkkkkkkkkkkkkkkq",
        "qsrqkkkkvvvvvvvvvvvvkq","qsrqkvvvvCCCCCCvvvCCkq","qrrqkvvvvDEEEEDvvvDEkq",
        "qqrqkvvvvBBBBBBvvvBBkq", "qrqqkvvvvvvvvvvvvvvvkq","qrrqqkkkkkkkkkkkkkkkq",
        ".qqrrssttsssssstttsrq", "...qqrrsrqqqrrrssrq","......qqqrssttssrq",".........qqqqqq"
      ]);
      stamp(10,11,[".kkk","kqtqk","kqssqk","krssqk","krCCqk","kqrrqk",".kqqk"]);
      stamp(14,5,["kDk","kBk",".qk",".qk"]);
    } else if(helm) {
      stamp(10,6,[
        ".........QQQQQQ", "......QQRSSSTTTSSQ", "....QRRSSSTTTTSSSRQQ",
        "...QRSSTTUTTSSSSSSSRQ","..QRSSTUTTSSSSSSSSSSRQ","..QRSSTTSSSSRRRSSSSSSQ",
        ".QRRSSSSSRRRRRRRRRRRRRQ",".QRRSSRRqyYzzzYqrrrsssrq",
        ".QRRSSrqyzZZzzzYYYyyyyyyq",".QRRSSRQkkkyYykkkkkkkkkkk",
        "..QRSRQk......yk", "..QRSRQk......yk", "..QRRRQk......k",
        "..QRRRQq......k", "...QRRQq", "...QRSRq", "....QRRq", ".....QQq"
      ]);
      stamp(16,2,[
        "....nnnnnn", "..nnopppponn", ".noppnnmmonn", "nommmlllkmnn", "mlkk...kYzy",
        "lk.....kyYy",".......kyYy", "........ky"
      ]);
    }
    if(animal) {
      if(rabbit) {
        stamp(13,2,[".55","5665","5445","54K5","54K4","44K4","34K4","34K4","33K3","333"]);
        stamp(26,2,["..55",".5665","55445","54K45","54K44","44K43","44K43","34K33","3333"]);
      } else {
        stamp(10,cat?5:2,[
          "55", "565", "5665", "56K45", "55KK45", "55KHH45", "54KHHH45",
          "44KHHHH45", "34HHG5555", "34455443", "344433", "3332"
        ]);
        stamp(26,cat?5:2,[
          ".....55", "....565", "...5665", "..54K65", ".54KK55", "54HHK55",
          "44HHK44", "44HHG44", ".445543", "..4433"
        ]);
      }
      if(!helm && !robot) stamp(14,10,["..454", ".4554", "4543", "43"]);
    }
    if(horns) {
      stamp(8,3,["9", "98", "988", ".988", ".8788", "..7888kk", "...77788k", "....77877k", "......777k"]);
      stamp(27,3,[".......9", "......89", ".....889", "....889", "...8878", "..8877", ".7877", "7877", "777"]);
    }
    const hat=tallHat || mage && !animal && !hood && !helm && !crown && !horns;
    if(hat && take===1) {
      stamp(8,2,[
        "............ij", "..........iijj", ".........ijjihh",
        "........ijjihhh", ".......ijjihhhhg", "......ijjihhhhhgg", ".....ijjihhhhhgggf",
        "....ihhggggyyyyyyyy", "..ihhgyYYzzzzzYYyyyyy", ".hgyYzYYgggfggghhhhhhhh",
        "iyZYygggghhhhiiiiiiiiiiiii", "yyghhiiiiiiiiihhhhhhhhhhhhhhi",
        "giiiiihhhhhhhhggggggggggggghhi","ggggggggffffffffffffffffffffgg",
        "ffffffff..................ffff"
      ]);
    } else if(hat && take!==2 || tallHat) {
      stamp(5,2,[
        "..........jjjj", "........ijiiihhi", ".......ijhgggghhi", "......ighkk..ghhhi",
        "......gf....ghiihhi", "...........ghiiihhhg", "..........ghhihhhhggg", ".........ggghhhhhhgggg",
        "........fgggyYzYygggggf", ".......ghgggyZQZyggggggf", ".....fgggghhhyYyhhhhhhggfff",
        "...fghhiiiiiiihiiihhhhhhhhgggff", ".ghhihhggggggggggggggggggghhhhggf",
        "fgggggfffffffffffffffffffffgggggf","fffffff....................fffff"
      ]);
    } else if(crown) {
      stamp(18,4,[
        "......Z", "......Y", "z....zYz....z", "YY..zYzYz..YY", "yYzzYYCYYzzYy",
        "yYzYyCDCyyzYy","yYzyYYCYYyzYy","yyyYzzzzzYyyy"
      ]);
    }
    if(hat && take===2 && !tallHat) {
      stamp(11,5,[
        "......hhhg", "....ijjjigghh", "..hhhhiihhggghi", ".hhijiiiihhhghhh",
        "giihhhhhhhhggghhhii", "ghhgggyYYyyyggggghhh", "gggYYykkkkkkyYYyyyyyy",
        "YYykk.........kkkkkkk", "ykk"
      ]);
    }
    if(moon && mage && !animal && !hood && !helm && !crown && !horns) {
      stamp(16,7,["..zZ", ".zYg", "zZgg","zYgh..Y", ".Yzzzz", "..yYy"]);
      stamp(9,31,[".y","yZy",".Y"]);
    }
    if(pirate) {
      stamp(8,5,[
        "..........fffffff", "........fggghhhhggf", "......fgghhhiihhggggf", "....fgggghhWWWhhhgggggf",
        "fffgghhhhhhWkWhhhggggggfff", "YyggghhhghhWWWhggghhhhggyY", "gYygggggghWgWgWggggggggyYg",
        "gghYYYYYyyyyyyyyyyyyYYYYhg", "fggggggghhhhhhhhhhhggggggf","..ffffffffffffffffffffff"
      ]);
      stamp(19,14,["k","kk",".kkkk",".kkkk",".kkkk","..kk"]);
    }
    if(glasses) stamp(18,15,[
      ".kkkkkkk..kkkkk","ky.....kky....k","k......kk.....k","k......k.k....k",
      ".k....k..k....k", "..kkkk....kkkk"
    ]);
    if(goggles) stamp(17,10,[
      "..kkkkk..kkkkk", ".kyYYYykkyYYYyk", ".kYDECyYYyDECYk", ".kYDCBykkyDCBYk", ".kyyyykk.kyyyyk"
    ]);
    if(scarf) stamp(13,22,[
      "kk...kmmmmmmmmmmk", "kllkkmnnooooooonnk", ".kmmnoooonnnnnnmk",
      "..kmnonnnmmmmmmlk", "...kmmmmmnnnnnlk", ".....kllmmmmmkk", "........kllkk"
    ]);
    else if(cloak || mage || armor || hood) stamp(14,23,[
      "kVVwwwwwwwxxwwwk", ".VwwxyYyxxxwwVVk", "..VwxyZYywwwwVk", "...VwyywwVVVkk"
    ]);
    if(thief && !muzzle && !robot) {
      stamp(19,15,[
        "kkkkkAAkkkAk","kkkkkkAkkkkk","kkkDEkAkkEDk","kkkCBkAAkBCk","kkkkkkkkkkkk"
      ]);
      stamp(13,18,[".kyk","kyZyk",".kyk"]);
    }
    if(helm && !muzzle && !robot) {
      stamp(24,16,["..y", ".kYk", ".kyk", "..k"]);
      stamp(20,31,["rssYsssr","qrrYrrrq","qqyZyqqq"]);
    }
    // A new take changes construction, even when all colors were specified.
    // The shoulder, jaw and boot anchors do not move between alternatives.
    if(take===1) {
      if(helm || robot) stamp(26,6,[
        "........ut", ".......uts", "......utrr", ".....utrr", "....utrr", "...utrr", "...trr"
      ]);
      if(helm) stamp(18,14,[
        "kYzzZzzYYYyyyyyYyk", "krrssttsssssrrrrrk", "kqqqqqqqqqqqqqqqqk",
        "kkkEDDCkkkDDEkkk", "kykkBBBkkkBBBkky", "krskkkkkkkkkksrk",
        "krssttttttsssrqk", ".kqrssrrqrrssqk", "..kqrrqqqqrrqk", "....kqqrrrqqk"
      ]);
      if(robot) stamp(16,13,[
        "kkkrrrrrrrrrrqkk", "kkkrtttttttttrkk", "kkrtkkkkkkkkktrk",
        "kkrkkkDDDDDDkkrk", "kkrtkkkkkkkkktrk", "kkkrsssssssssrkk"
      ]);
      if(thief || hood) stamp(11,24,[
        "....SyYYyyyyyyYyRRQ", "...SYYQQQQQQQQQYyQ", "..SYYQSRRSSRSRRRYQ",
        ".SYYQSRQQRSQQRRSQ", "SYyQSRQ..QSRQ", "YyQSRQ....QSRQ"
      ]);

      if(robot || helm) stamp(9,6,[
        "st", "stu", "qstt", ".qsst", "..qsst", "...qsstt", "....qrrrs", ".....qqq"
      ]);
      else if(hood || mage) stamp(11,12,[
        "....yzz", "...yZY", "..yZY..", ".yYy", "yYy", "yy"
      ]);
      else stamp(9,11,[
        ".nl..nl", "nonlnonl", "nnnyznnl", ".mnllml", "..l.l"
      ]);
      stamp(14,27,[".yYy","yZDzy",".yYy"]);
    } else if(take===2) {
      if(robot) stamp(13,9,[
        "..sttttussrrq", ".sutttttssrrrrrq", ".stqrrsstttttttttq", "qrrrrqrrqqqqqqqqqq",
        "qrrsqkkkkkkCCDDCCkkk", "qrrrqkkkkCDDDEEEDCkk", "qrrrqkkkkCDEEEEEEDkk",
        "qrrrqkkkkBCDEEEEDCkk", "qrrqqkkkkkBBCCCCBkkk", "qrrqqkkkkkkkkkkkkkkk",
        "qqrrrqqqqqqqqqqqqqq"
      ]);
      if(helm) stamp(7,7,[
        ".RR", ".SSR", "..SSR", "...SSR", "....SRRRSS",
        "..RSSSTTTSQQ", ".RSSSTTUUTTSSSQQ", "RSSSTTUUUTTSSSSQQ",
        "RSTTSSRRRRRSSSSSRQ","RRRRRQQQQQQQQRRRQQ","RQ"
      ]);
      if(thief && !muzzle && !robot) stamp(19,15,[
        "kHHIIIHHHHHII","IkWkkIJJJkWkk","IkBCkIJJJkCBk",
        "IkCDkIJHJkDCk","HkkkIIJJIIkkk","GKKIIIJJIIIKH",
        ".GIIIIFFIIIG", "..GHHIIIIIG"
      ]);

      if(robot || helm) stamp(13,12,[".qq", "qstq", "qstq", "qstq", "qrrq", ".qq"]);
      else stamp(12,13,[".y.", "yZy", ".y.", ".y.", "yzy", ".y."]);
      stamp(18,32,["kNNNNk","kOOOOOk","kMMzyMk","kMNNNMk",".kkkkk"]);
    }
    // A single dark rim follows exposed ink. No square shadow or matte.
    const used=new Set();
    const rows=grid.map((line,y)=>line.map((key,x)=>{
      if(key==="." && [grid[y-1]?.[x],grid[y+1]?.[x],line[x-1],line[x+1]]
        .some(other=>other && other!=="." && other!=="k")) key="k";
      if(key!==".") used.add(key);
      return key;
    }).join(""));
    const name=robot?"automaton":animal?(cat?"cat":rabbit?"hare":/늑대|wolf/.test(text)?"wolf":"fox"):
      horns?"horned":elf?"forest":"traveler";
    return {name:name+"-"+(mage?"sage":thief?"shadow":armor?"guard":archer?"archer":pirate?"captain":"seeker"),
      palette:Object.fromEntries([...used].map(k=>[k,palette[k]])),frames:[{ms:100,rows}]};
  }
  return {create};
})();
