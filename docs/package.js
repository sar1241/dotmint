// A standalone project retains edits for every character and action.
function motionJSON(rig) {
  const text = JSON.stringify({version: rig.skeleton ? 2 : 1, ...rig}, null, 2) + "\n";
  return new Blob([text], {type: "application/json"});
}

// Game archives are shareable. Include only the edits that rendered this clip.
function clipMotionJSON(rig, frameCount) {
  const {config} = rig;
  const edits = {};
  for (let i = 0; i < frameCount; i++) {
    const key = motionEngine.frameKey(config, i);
    if (Object.hasOwn(config.edits, key)) edits[key] = config.edits[key];
  }
  return motionJSON({...rig, config: {...config, edits}});
}

function portableName(name) {
  return /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(name) ? 'sprite-'+name : name;
}
async function gamePackage(doc, rig = null) {
  doc = {...doc, name:portableName(doc.name)};
  const zip = dotmintZip();
  const entry = await addGameAnimation(zip, doc, rig, "");
  const summary = `Dotmint · ${entry.name}
한 칸당 ${entry.width} × ${entry.height}px, 총 ${entry.frameCount}장, 재생 시간 ${entry.durationMs}ms
${entry.image}와 ${entry.atlas}을 같은 폴더에 두세요.`;
  zip.add("README.txt", summary + gameInstructions(!!rig));
  return zip.finish();
}

// Only these fixed directories can hold nested Unity assets in a move set.
const customMoveFolders = Object.freeze({
  idle:"001-idle/", walk:"002-walk/", run:"003-run/", jump:"004-jump/",
  slash:"005-slash/", combo:"006-combo/", hurt:"007-hurt/", float:"008-float/"
});

async function customGamePackage(doc, action = "custom", meta = {}) {
  const zip = dotmintZip();
  await addCustomGame(zip, doc, customClip(doc, action, meta));
  return zip.finish();
}

async function customMoveBundle(items) {
  const folders = Object.entries(customMoveFolders);
  if (!Array.isArray(items) || items.length !== folders.length)
    throw Error("캐릭터의 동작 8개가 모두 필요합니다.");
  // Snapshot all eight clips before encoding the first sheet. Subsequent
  // canvas edits must not leak into an export already in progress.
  const jobs = folders.map(([action, prefix]) => {
    const item = items.find(x => x?.action === action);
    if (!item) throw Error("동작 8개를 중복 없이 선택하세요.");
    const clip = customClip(item.doc, action, item.meta);
    return structuredClone({prefix, doc:item.doc, clip});
  });
  const zip = dotmintZip();
  for (const {prefix, doc, clip} of jobs) {
    const folder = {add: (name, data) => zip.add(prefix + name, data)};
    await addCustomGame(folder, doc, clip);
  }
  return zip.finish();
}

// Custom artwork has no generated motion rig. Keep its original pixel source
// and accept only the current clip's game coordinates, never a whole project.
function customClip(doc, action, meta) {
  validate(doc);
  if (typeof action !== "string" || (action !== "custom" && !Object.hasOwn(customMoveFolders, action)))
    throw Error("내보낼 동작 이름을 확인하세요.");
  const w = doc.frames[0].rows[0].length, h = doc.frames[0].rows.length;
  const count = doc.frames.length;
  const {pivot = [w/2, h], hits = [], sockets = []} = meta ?? {};
  const between = (v, max) => Number.isFinite(v) && v >= 0 && v <= max;
  if (!Array.isArray(pivot) || pivot.length !== 2 || !between(pivot[0], w) || !between(pivot[1], h))
    throw Error("기준점은 프레임 안에 있어야 합니다.");
  if (!Array.isArray(sockets) || (sockets.length && sockets.length !== count) ||
      Array.from(sockets).some(p => !Array.isArray(p) || p.length !== 3 ||
        !between(p[0], w) || !between(p[1], h) || !Number.isFinite(p[2])))
    throw Error("프레임별 소켓 좌표와 각도를 확인하세요.");
  if (!Array.isArray(hits)) throw Error("판정 목록을 확인하세요.");
  const bounds = Array.from(hits, hit => {
    const {index, x, y, w: width, h: height} = hit ?? {};
    if (!Number.isInteger(index) || index < 0 || index >= count ||
        !between(width, w) || !between(height, h) || !width || !height ||
        !between(x, w-width) || !between(y, h-height)) throw Error("판정 위치와 크기를 확인하세요.");
    return {index, x, y, w:width, h:height};
  });
  const loop = ["idle", "walk", "run", "float"].includes(action);
  return {action, loop, pivot:[...pivot], hits:bounds, sockets};
}

async function addCustomGame(zip, doc, clip) {
  const {action, loop} = clip;
  const entry = await addGameAnimation(zip, doc, null, "", null, clip);
  const {width:w, height:h, frameCount:count} = entry;
  const instructions = `Dotmint · ${entry.name} · ${action}
한 칸당 ${w} × ${h}px, 총 ${count}장, ${entry.durationMs}ms · ${loop ? "반복" : "한 번 재생"}

Godot 4
${entry.image}와 ${entry.godot}를 프로젝트의 같은 폴더에 넣으세요.
AnimatedSprite2D의 Sprite Frames에 .tres를 연결하고 애니메이션 ${entry.name}을 선택하세요.
Centered를 끄고 Offset을 (${-clip.pivot[0]}, ${-clip.pivot[1]})으로 설정하세요. Texture Filter는 Nearest입니다.

Unity 2D
Unity 에디터를 닫고 압축을 푼 폴더를 Assets 아래 새 폴더로 복사하세요.
필요한 파일은 ${entry.image}, ${entry.image}.meta, Unity/${entry.name}.anim입니다.
Unity 폴더의 빈 .gdignore는 Godot이 Unity용 .anim 파일을 건너뛰도록 합니다.
프로젝트를 열고 텍스처의 Sprite Mode가 Multiple인지 확인하세요. 100픽셀이 1유닛입니다.
.anim을 Animator Controller에 추가하고 SpriteRenderer가 있는 오브젝트의 Animator에 연결하세요.
샘플은 초당 100개입니다. 마지막 키는 마지막 그림의 유지 시간을 맞춥니다.
내보낼 때마다 시트 GUID가 달라집니다. 이미 연결한 .meta를 덮어쓰지 마세요.
같은 ZIP을 두 번 복사하면 GUID가 충돌하므로 새 복사본이 필요하면 다시 내보내세요.
Unity 버전에 따라 자동 설정이 적용되지 않으면 Sprite Editor에서 ${w} × ${h}px로 자르고
${entry.atlas}에 기록한 프레임 순서와 시간을 적용하세요.

${entry.atlas}의 meta.dotmint에 픽셀 기준점 pivot, 동작 action, 반복 여부 loop가 있습니다.
hits의 index는 0부터 센 프레임 번호, timeMs는 해당 장의 시작 시각입니다.
판정 x, y, w, h와 sockets의 [x, y, 각도]는 각 프레임의 왼쪽 위를 기준으로 합니다.
판정과 소켓은 게임 코드에서 연결하세요. 이 묶음은 실행 스크립트를 포함하지 않습니다.`;
  zip.add("README.txt", instructions + gameInstructions(false));
}

async function motionPackage(configs, render, progress, signal) {
  if (!Array.isArray(configs) || configs.length < 1 || configs.length > 100)
    throw Error("한 번에 모션 1~100개를 내보낼 수 있습니다.");
  const zip = dotmintZip();
  const animations = [];
  const total = configs.length;
  // Keep only one rendered sprite in flight. Yield so the browser can paint
  // progress and handle cancellation even when encoding tiny sheets.
  for (let i = 0; i < total; i++) {
    signal?.throwIfAborted();
    const {doc, rig} = render(configs[i]);
    if (!rig) throw Error((i + 1) + "번째 모션에 리그 정보가 없습니다.");
    const folder = String(i + 1).padStart(3, "0") + "-" + doc.name + "/";
    animations.push(await addGameAnimation(zip, doc, rig, folder, signal));
    progress?.(i + 1, total);
    if (i + 1 < total) await new Promise(resolve => setTimeout(resolve, 0));
  }
  signal?.throwIfAborted();
  zip.add("manifest.json", {version: 1, count: total, animations});
  zip.add("README.txt", `Dotmint · 모션 ${total}개
manifest.json의 animations에서 순서대로 각 모션의 파일 경로를 찾을 수 있습니다.
각 폴더 안의 PNG, JSON, TRES는 함께 옮기세요.` + gameInstructions(true));
  return zip.finish();
}

function gameInstructions(motion) {
  return `

시트는 한 줄에 최대 8장입니다. 왼쪽 위부터 오른쪽으로 한 줄씩 재생하세요.
마지막 줄의 빈칸은 건너뛰세요. 여백과 간격은 0px입니다. 자동 자르기는 끄세요.
필터는 Nearest 또는 Point로 설정하고 밉맵과 손실 압축은 끄세요.

JSON은 Aseprite 배열 형식입니다. frames[].frame은 시트 왼쪽 위 기준 픽셀 좌표와 크기,
duration은 각 장의 재생 시간(ms)입니다. meta.dotmint.pivotNormalizedTopLeft는
프레임 왼쪽 위를 원점으로 한 기준점입니다. 엔진이 왼쪽 아래를 원점으로 사용하면
(x, 1 - y)로 변환하세요. 모든 프레임에 같은 기준점을 적용하세요.
${motion ? `
meta.dotmint.hits의 index는 0부터 시작하는 프레임 번호, timeMs는 해당 프레임의 시작 시각(ms)입니다.
판정 영역과 sockets의 [x, y, angle] 좌표는 시트 전체가 아닌 각 프레임의 왼쪽 위를 기준으로 합니다.
.motion.json에는 이 동작의 설정과 편집값, 원본 기준점, 판정 영역, 소켓이 들어 있습니다.
골격 버전 2의 skeleton.joints에는 각 프레임의 관절 좌표가 픽셀 단위로 들어 있습니다.

Godot 4에서는 .tres를 PNG 옆에 두고 AnimatedSprite2D의 Sprite Frames에 연결하세요.
Centered를 끄고 Offset에 .motion.json의 pivot 값을 부호를 바꿔 입력하세요.
예를 들어 pivot이 [24, 44]이면 Offset은 (-24, -44)입니다.
` : ""}
도트 그림을 다시 편집하려면 Dotmint의 열기에서 .sprite.json을 선택하세요.

Dotmint가 제공하는 기본 그림과 동작은 CC0 1.0으로 출처 표시 없이 상업적으로 사용할 수 있습니다.
사용자가 직접 만든 부분이나 외부에서 불러온 자료에는 CC0가 자동 적용되지 않습니다.
`;
}

// Place each frame without trimming so pivots and attachment points stay valid.
async function addGameAnimation(zip, doc, rig, folder, signal, clip = null) {
  signal?.throwIfAborted();
  const {frames, palette} = doc;
  const name = clip ? portableName(doc.name) : doc.name;
  if (!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(name)) throw Error("모션 파일 이름을 확인하세요.");
  const w = frames[0].rows[0].length, h = frames[0].rows.length;
  const count = frames.length;
  const columns = Math.min(count, 8), rows = Math.ceil(count / columns);
  const info = clip ?? rig;
  const [px, py] = info ? info.pivot : [w / 2, h];
  const starts = [];
  let durationMs = 0;
  for (const frame of frames) {
    starts.push(durationMs);
    durationMs += frame.ms;
  }
  const dotmint = {
    columns, rows, spacing: 0, durationMs,
    pivotNormalizedTopLeft: {x: px / w, y: py / h}
  };
  if (clip) Object.assign(dotmint, {action:clip.action, loop:clip.loop, pivot:clip.pivot});
  if (info) {
    dotmint.sockets = info.sockets;
    if (rig?.skeleton) dotmint.skeleton = rig.skeleton;
    dotmint.hits = info.hits.map(hit => {
      if (!Number.isInteger(hit.index) || hit.index < 0 || hit.index >= count)
        throw Error("타격 프레임 번호가 모션 범위를 벗어났습니다.");
      return {...hit, timeMs: starts[hit.index]};
    });
  }
  const sheet = document.createElement("canvas");
  sheet.width = w * columns;
  sheet.height = h * rows;
  const ctx = sheet.getContext("2d");
  const atlas = {
    frames: frames.map((f, i) => {
      const x = (i % columns) * w, y = Math.floor(i / columns) * h;
      ctx.setTransform(1, 0, 0, 1, 0, y);
      paint(ctx, f.rows, palette, x);
      return {
        filename: name + "-" + String(i).padStart(3, "0") + ".png",
        frame: {x, y, w, h}, rotated: false, trimmed: false,
        spriteSourceSize: {x: 0, y: 0, w, h}, sourceSize: {w, h}, duration: f.ms
      };
    }),
    meta: {
      app: "Dotmint", image: name + ".png", format: "RGBA8888",
      size: {w: sheet.width, h: sheet.height}, scale: "1",
      frameTags: [{name, from: 0, to: count - 1, direction: "forward"}],
      dotmint
    }
  };
  const base = folder + name;
  const entry = {
    name, width: w, height: h, frameCount: count, durationMs,
    image: base + ".png", atlas: base + ".json", sprite: base + ".sprite.json"
  };
  // Snapshot all editable data before the asynchronous PNG encode.
  zip.add(entry.atlas, atlas);
  zip.add(entry.sprite, doc);
  if (info) {
    entry.godot = base + ".tres";
    zip.add(entry.godot, godotFrames({name, frames}, rig, columns, clip?.loop));
  }
  if (clip) unityAssets(zip, name, atlas);
  const motion = rig && clipMotionJSON(rig, count);
  const png = await new Promise(resolve => sheet.toBlob(resolve, "image/png"));
  sheet.width = sheet.height = 0;
  signal?.throwIfAborted();
  if (!png) throw Error("스프라이트 시트를 생성하지 못했습니다.");
  zip.add(entry.image, new Uint8Array(await png.arrayBuffer()));
  if (motion) {
    entry.motion = base + ".motion.json";
    zip.add(entry.motion, new Uint8Array(await motion.arrayBuffer()));
  }
  signal?.throwIfAborted();
  return entry;
}

// ZIP STORE. Turn each completed entry into an immutable Blob, allowing its
// temporary buffers to be collected before rendering the next animation.
function dotmintZip() {
  const utf8 = new TextEncoder();
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i;
    for (let b = 0; b < 8; b++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
    table[i] = v;
  }
  function crc32(data) {
    let crc = 0xffffffff;
    for (const b of data) crc = (crc >>> 8) ^ table[(crc ^ b) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }
  function u16(n) { return [n & 255, (n >>> 8) & 255]; }
  function u32(n) { return [...u16(n), ...u16(n >>> 16)]; }

  const parts = [], directory = [];
  let offset = 0;
  const zipNames = new Set();
  function add(filename, content) {
    const standard = /^(?:[0-9]{3}-[a-z0-9_-]{1,48}\/)?[a-z0-9][a-z0-9_-]{0,47}\.(?:motion\.json|sprite\.json|png|json|tres|txt)$/i;
    const unity = /^(?:[a-z0-9][a-z0-9_-]{0,47}\.png\.meta|Unity\/[a-z0-9][a-z0-9_-]{0,47}\.anim)$/;
    if (typeof filename !== "string") throw Error("ZIP에 넣을 파일 이름을 확인하세요.");
    const prefix = Object.values(customMoveFolders).find(p => filename.startsWith(p)) || "";
    const asset = filename.slice(prefix.length);
    const ignore = asset === "Unity/.gdignore" && content === "";
    if (!(standard.test(filename) || unity.test(asset) || ignore)
      || filename.includes("\n") || filename.includes("\r") || zipNames.has(filename.toLowerCase()))
      throw Error("ZIP에 넣을 파일 이름을 확인하세요.");
    zipNames.add(filename.toLowerCase());
    const data = content instanceof Uint8Array ? content :
      utf8.encode(typeof content === "string" ? content : JSON.stringify(content, null, 2) + "\n");
    const path = utf8.encode(filename);
    if (offset + directory.length + 98 + 2 * path.length + data.length > 256 * 1024 * 1024)
      throw Error("ZIP 크기가 256MB를 넘어요. 모션을 나눠서 내보내세요.");
    // Version 2.0, UTF-8 names, stored data, fixed DOS date 1980-01-01.
    const common = [
      ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(33),
      ...u32(crc32(data)), ...u32(data.length), ...u32(data.length),
      ...u16(path.length), ...u16(0)
    ];
    const header = new Uint8Array([...u32(0x04034b50), ...common, ...path]);
    parts.push(new Blob([header, data]));
    directory.push(...u32(0x02014b50), ...u16(20), ...common,
      ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...path);
    offset += header.length + data.length;
  }
  function finish() {
    const end = new Uint8Array([
      ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(parts.length), ...u16(parts.length),
      ...u32(directory.length), ...u32(offset), ...u16(0)
    ]);
    return new Blob([...parts, new Uint8Array(directory), end], {type: "application/zip"});
  }
  return {add, finish};
}
