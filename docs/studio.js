"use strict";

const $ = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const paths = {
  save:"M4 3h13l4 4v14H3V3h1M7 3v6h9V3M7 21v-8h10v8",
  image:"M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.5",
  dice:"M5 3h14l2 2v14l-2 2H5l-2-2V5zM7.5 7.5h.5m8 0h.5M12 12h.5m-5 4.5h.5m8 0h.5",
  prev:"M5 5v14M19 5 8 12l11 7z", next:"M19 5v14M5 5l11 7-11 7z",
  flip:"M12 2v20M3 17l5-10v10zM21 17 16 7v10z",
  joints:"M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 7v7m-8-3 8-2 8 2M6 21l6-7 6 7",
  idle:"M12 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6 14l1-5h10l1 5M12 9v6l-3 6M12 15l3 6",
  walk:"M14 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4M5 13l2-4 6-1-2 6 5 3 1 5M11 14l-2 5-5 2M13 8l3 4h4",
  run:"M17 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4M5 10l4-3 6 2-5 6 6 1-2 6M10 15l-4 4H2M15 9l2 3h5",
  jump:"M12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M4 4l3 6 5 1 5-1 3-6M12 11v5l-5 4M12 16l5 4",
  sword:"M4 20l5-5M5 11l8 8M7 13 17 3h4v4L11 17",
  swords:"M3 21l5-5m-4-3 7 7m-5-5L18 3h3v3L9 18M3 3h3l3 3-3 3-3-3zM21 21l-6-6m-2 5 7-7",
  hurt:"M13 2 4 14h7l-1 8 10-13h-8z",
  float:"M12 3v12M7 8l5-5 5 5M4 15q-4 2 0 4t16 0q4-2 0-4",
  tiles: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  close: "M6 6l12 12M6 18 18 6",
  sparkles: "m10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4zM19 2v6M16 5h6M20 17v4m-2-2h4",

  book: "M12 6Q6 3 2 5v15q4-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  folder: "M2 18V5h7l2 3h10v3M2 19l3-8h17l-3 8z",
  download: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  plus: "M5 12h14M12 5v14", minus: "M5 12h14",
  box: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7 5l9 5",
  monitor: "M2 4h20v13H2zM12 17v4m-5 0h10",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  undo: "M4 11h10a6 6 0 0 1 6 6v2M9 6l-5 5 5 5", redo: "M20 11H10a6 6 0 0 0-6 6v2M15 6l5 5-5 5",
  grid: "M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18",
  cross: "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M12 1v5m0 12v5M1 12h5m12 0h5",
  layers: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  pen: "m3 21 1-5L17 3l4 4L8 20zM14 6l4 4",
  eraser: "M10 21H7l-5-5L15 3l7 7-11 11h10M8 10l7 7",
  bucket: "m11 4 9 9-9 9-9-9zM5 2l7 7M3 13h16M21 17q-3 4 0 4t0-4z",
  pick: "m14 6 4-4q5 0 4 4l-4 4M11 5l8 8M13 8 3 18v3h3l10-10",
  palette: "M12 2a10 10 0 0 0 0 20c5 0-2-6 4-6h2C26 16 22 2 12 2zM7 9h.5M11 6h.5M16 7h.5M18 11h.5",
  sliders: "M3 6h5m4 0h9M8 4h4v4H8zM3 16h10m4 0h4M13 14h4v4h-4z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
  play: "M6 4v16l13-8z", pause: "M6 4v16h4V4zM14 4v16h4V4z",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  trash: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"
};
function icon(key) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS(svg.namespaceURI, "path");
  for (const [attr, val] of Object.entries({
    viewBox:"0 0 24 24", fill:["play","pause"].includes(key) ? "currentColor" : "none",
    stroke:"currentColor", "stroke-width":1.8, "stroke-linecap":"round",
    "stroke-linejoin":"round", "aria-hidden":"true"
  })) svg.setAttribute(attr, val);
  path.setAttribute("d", paths[key]);
  svg.append(path);
  return svg;
}
all("[data-i]").forEach(el => el.prepend(icon(el.dataset.i)));
function button(label, run) {
  const el = document.createElement("button");
  el.setAttribute("aria-label", label);
  el.onclick = run;
  return el;
}
function pressed(el, value) { el.setAttribute("aria-pressed", String(value)); }
function toggle(el) {
  const value = el.getAttribute("aria-pressed") !== "true";
  pressed(el, value);
  return value;
}
function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").hidden = true, 3000);
}

const labels = ["버섯 고양이", "작은 기사", "새싹 정령", "별빛 물약"];
const actions = ["IDLE", "WALK", "FLOAT", "BUBBLE"];
const symbols = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const two = i => String(i).padStart(2, "0");
const canvas = () => document.createElement("canvas");
let sprite, preset, width, height, index, color;
let undo = [], redo = [], tool = "pen", onion = false, stroke;
let playing = false, last = 0, elapsed = 0, saved, pixelDocument = 0;
const frame = () => sprite.frames[index];
const drawing = $("drawing");

function validate(data) {
  function fields(obj, keys) {
    return obj && typeof obj === "object" && !Array.isArray(obj) &&
      Object.keys(obj).sort().join(" ") === keys;
  }
  if (!fields(data, "frames name palette") || typeof data.name !== "string" ||
      !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(data.name))
    throw Error("편집 원본 JSON의 name, palette, frames를 확인하세요.");
  if (!data.palette || typeof data.palette !== "object" || Array.isArray(data.palette) ||
      !Object.keys(data.palette).length || Object.entries(data.palette).some(([k,v]) =>
        !/^[a-zA-Z0-9]$/.test(k) || typeof v !== "string" || !/^#[a-f0-9]{6}$/i.test(v)))
    throw Error("팔레트는 영문 또는 숫자 한 글자와 #RRGGBB 색을 사용하세요.");
  const frames = data.frames;
  if (!Array.isArray(frames) || !frames.length || frames.length > 128)
    throw Error("프레임 수는 1~128장입니다.");
  const h = frames[0]?.rows?.length, w = frames[0]?.rows?.[0]?.length;
  frames.forEach((f, i) => {
    if (!fields(f, "ms rows") || !Number.isInteger(f.ms) || f.ms < 20 || f.ms > 5000 || f.ms % 10)
      throw Error((i+1) + "번 프레임 시간을 확인하세요. 20~5000ms, 10ms 단위입니다.");
    if (!Array.isArray(f.rows) || !h || h > 128 || !w || w > 128 || f.rows.length !== h ||
        f.rows.some(r => typeof r !== "string" || r.length !== w ||
          [...r].some(p => p !== "." && !Object.hasOwn(data.palette, p))))
      throw Error((i+1) + "번 프레임의 크기(1~128px)와 색 기호를 확인하세요.");
  });
}

// Keep the sheet, frame buttons and preview on the same native pixel grid.
function paint(ctx, rows, palette, dx = 0) {
  rows.forEach((row,y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      ctx.fillStyle = palette[row[x]];
      ctx.fillRect(dx+x, y, 1, 1);
    }
  });
}
function draw(c, rows, palette, previous) {
  c.width = rows[0].length;
  c.height = rows.length;
  const ctx = c.getContext("2d");
  if (previous) {
    ctx.globalAlpha = .32;
    paint(ctx, previous, palette);
    ctx.globalAlpha = .72;
  }
  paint(ctx, rows, palette);
}
function fit() {
  const field = $("field");
  const unit = Math.max(1, Math.floor(Math.min((field.clientWidth-32)/width, (field.clientHeight-32)/height)));
  const style = $("paper").style;
  style.width = width*unit + "px";
  style.height = height*unit + "px";
  style.setProperty("--cell", unit + "px");
  style.setProperty("--check", Math.max(2*unit, 16) + "px");
  $("zoom").textContent = unit + "×";
}
function showPose() {
  const prev = onion && !playing && sprite.frames.length > 1;
  draw(drawing, frame().rows, sprite.palette, prev && sprite.frames.at(index-1).rows);
  draw($("mini"), frame().rows, sprite.palette);
}
function choose(i, reveal = false) {
  const buttons = $("frames").children;
  if (buttons[index]) pressed(buttons[index], false);
  index = (i + sprite.frames.length) % sprite.frames.length;
  const btn = buttons[index];
  pressed(btn, true);
  if (reveal) {
    const strip = $("frames");
    const rect = btn.getBoundingClientRect(), box = strip.getBoundingClientRect();
    if (rect.left < box.left) strip.scrollLeft += rect.left - box.left - 3;
    if (rect.right > box.right) strip.scrollLeft += rect.right - box.right + 3;
  }
  $("ms").value = frame().ms;
  showPose();
}
function play(value) {
  playing = value && sprite.frames.length > 1;
  $("play").replaceChildren(icon(playing ? "pause" : "play"));
  $("play").setAttribute("aria-label", playing ? "일시 정지" : "재생");
  last = performance.now();
  elapsed = 0;
  showPose();
}
function tick(now) {
  if (playing && !document.hidden) {
    elapsed += Math.max(0, Math.min(250,now-last)) * Number($("speed").value);
    let i = index;
    while (elapsed >= sprite.frames[i].ms) {
      elapsed -= sprite.frames[i].ms;
      i = (i+1) % sprite.frames.length;
    }
    if (i !== index) choose(i, true);
  }
  last = now;
  requestAnimationFrame(tick);
}
function timeline() {
  const n = sprite.frames.length;
  const ms = sprite.frames.reduce((s,f) => s+f.ms, 0);
  $("stats").textContent = n + " F · " + (ms/1000).toFixed(2) + " s";
  $("frames").replaceChildren(...sprite.frames.map(({rows,ms},i) => {
    const btn = button((i+1) + "번 프레임, " + ms + "ms", () => { play(false); choose(i); });
    const label = document.createElement("span"), time = document.createElement("small"), art = canvas();
    label.textContent = two(i+1);
    time.textContent = ms + " ms";
    draw(art, rows, sprite.palette);
    btn.append(label, art, time);
    return btn;
  }));
  const add = button("마지막에 빈 프레임 추가", () => insert(false));
  add.id = "add-frame";
  add.title = "빈 프레임 추가";
  add.append(icon("plus"));
  add.disabled = $("duplicate").disabled = n >= 128;
  $("frames").append(add);
  $("play").disabled = $("remove").disabled = n === 1;
  choose(index, true);
}
function selectColor(key) {
  color = key;
  for (const b of $("palette").children) pressed(b, b.dataset.key === key);
  $("color").value = $("hex").value = sprite.palette[color];
}
function palette() {
  const entries = Object.entries(sprite.palette);
  $("count").textContent = entries.length;
  $("add-color").disabled = entries.length >= symbols.length;
  $("palette").replaceChildren(...entries.map(([key, value]) => {
    const b = button("색 선택 " + value, () => {
      selectColor(key);
      if (tool !== "bucket") selectTool("pen");
    });
    b.title = value;
    b.dataset.key = key;
    b.style.background = value;
    return b;
  }));
  selectColor(color in sprite.palette ? color : entries[0][0]);
}
function selectTool(next) {
  tool = next;
  all("[data-tool]").forEach(el => pressed(el, el.dataset.tool === tool));
}
function historyButtons() {
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
}
function snapshot() {
  return { index, color, preset, pixelDocument, data: structuredClone(sprite) };
}
function remember(before) {
  undo.push(before);
  const limit = Math.min(50, Math.floor(10e6 / (width * height * sprite.frames.length)));
  if (undo.length > limit) undo.splice(0, undo.length - limit);
  redo = [];
  historyButtons();
}
function restore(from, to) {
  if (!from.length || stroke) return;
  play(false);
  to.push(snapshot());
  const previous = from.pop();
  if (pixelDocument !== previous.pixelDocument) document.dispatchEvent(new Event("pixel-document"));
  pixelDocument = previous.pixelDocument;
  sprite = previous.data;
  index = previous.index;
  color = previous.color;
  preset = previous.preset;
  refreshDocument();
}
function edit(fn) {
  if (stroke) return;
  play(false);
  remember(snapshot());
  fn();
  palette();
  timeline();
}
function dirty() { return JSON.stringify(sprite) !== saved; }
function load(data, sample = -1, generated = false) {
  validate(data);
  if (generated) remember(snapshot());
  else if (sprite && dirty() && !confirm("저장하지 않은 변경 사항을 버리고 새 작업을 여시겠어요?")) return;
  document.dispatchEvent(new Event("pixel-document"));
  pixelDocument++;
  preset = sample;
  sprite = structuredClone(data);
  if (!generated) {
    saved = JSON.stringify(sprite);
    undo = []; redo = [];
  }
  index = 0;
  color = Object.keys(data.palette)[0];
  selectTool("pen");
  refreshDocument();
  play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function refreshDocument() {
  height = frame().rows.length;
  width = frame().rows[0].length;
  $("title").textContent = labels[preset] || sprite.name;
  $("dimensions").textContent = width + " × " + height;
  all(".sample").forEach((b,i) => pressed(b, i === preset));
  $("frames").scrollLeft = $("palette").scrollTop = 0;
  palette();
  timeline();
  historyButtons();
  fit();
}
samples.forEach((data, i) => {
  const el = button(labels[i], () => load(data,i));
  const art = canvas(), name = document.createElement("span"), sub = document.createElement("small");
  el.className = "sample";
  draw(art, data.frames[0].rows, data.palette);
  name.textContent = labels[i];
  sub.textContent = actions[i] + " · " + data.frames.length + "F";
  name.append(sub);
  el.append(art,name);
  $("examples").append(el);
});

function pixel(x,y,key) {
  const rows = frame().rows, row = rows[y];
  rows[y] = row.slice(0,x) + key + row.slice(x+1);
}
function flood(x,y,key) {
  const rows = frame().rows, match = rows[y][x];
  if (match === key) return;
  const todo = [[x,y]];
  while (todo.length) {
    const [a,b] = todo.pop();
    if (rows[b]?.[a] !== match) continue;
    pixel(a,b,key);
    todo.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);
  }
}
function moveTo(x,y) {
  const dx = x-stroke.x, dy = y-stroke.y;
  const length = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i=1; i<=length; i++)
    pixel(stroke.x + Math.round(i*dx/length), stroke.y + Math.round(i*dy/length), stroke.key);
  stroke.x = x;
  stroke.y = y;
  showPose();
}
function point(e) {
  const rect = drawing.getBoundingClientRect();
  const x = Math.floor((e.clientX-rect.left)*width/rect.width);
  const y = Math.floor((e.clientY-rect.top)*height/rect.height);
  const inside = x>=0 && x<width && y>=0 && y<height;
  $("coords").replaceChildren(icon("cross"), inside ? "X " + two(x) + "  Y " + two(y) : "X —  Y —");
  const p = $("pointer");
  p.hidden = !inside;
  p.style.left = 100*x/width + "%";
  p.style.top = 100*y/height + "%";
  return inside && {x,y};
}
drawing.oncontextmenu = e => e.preventDefault();
drawing.onpointerdown = e => {
  if (stroke || !e.isPrimary || ![0,2].includes(e.button)) return;
  const pos = point(e);
  if (!pos) return;
  play(false);
  const {x,y} = pos;
  const action = e.button === 2 ? "eraser" : e.altKey ? "pick" : tool;
  if (action === "pick") {
    const key = frame().rows[y][x];
    if (key === ".") return selectTool("eraser");
    selectColor(key);
    return selectTool("pen");
  }
  if (action === "bucket") {
    if (frame().rows[y][x] !== color) edit(() => flood(x,y,color));
    return;
  }
  drawing.setPointerCapture(e.pointerId);
  stroke = {x,y,id:e.pointerId,before:snapshot(),key:action === "eraser" ? "." : color};
  moveTo(x,y);
};
drawing.onpointermove = e => {
  if (!e.isPrimary) return;
  const pos = point(e);
  if (pos && stroke?.id === e.pointerId) moveTo(pos.x,pos.y);
};
drawing.onlostpointercapture = e => {
  if (stroke?.id !== e.pointerId) return;
  if (frame().rows.some((row,i) => row !== stroke.before.data.frames[index].rows[i])) {
    remember(stroke.before);
    draw($("frames").children[index].querySelector("canvas"), frame().rows, sprite.palette);
  }
  stroke = null;
};
drawing.onpointerleave = () => {
  $("coords").replaceChildren(icon("cross"), "X —  Y —");
  $("pointer").hidden = true;
};
all("[data-tool]").forEach(el => el.onclick = () => selectTool(el.dataset.tool));
$("grid").onclick = () => $("mesh").hidden = !toggle($("grid"));
$("onion").onclick = () => {
  onion = toggle($("onion"));
  play(false);
};
$("undo").onclick = () => restore(undo,redo);
$("redo").onclick = () => restore(redo,undo);
$("play").onclick = () => play(!playing);
function setTime(ms) {
  const value = Math.max(20, Math.min(5000, Math.round(ms/10)*10));
  if (Number.isFinite(value) && value !== frame().ms) edit(() => frame().ms = value);
  $("ms").value = frame().ms;
}
$("ms").onfocus = () => play(false);
$("ms").onchange = () => setTime($("ms").valueAsNumber);
$("more").onclick = () => setTime(frame().ms+10);
$("less").onclick = () => setTime(frame().ms-10);
function insert(copy) {
  if (sprite.frames.length >= 128) return;
  edit(() => {
    const next = copy ? structuredClone(frame()) : {ms:frame().ms,rows:Array(height).fill(".".repeat(width))};
    index = copy ? index+1 : sprite.frames.length;
    sprite.frames.splice(index,0,next);
  });
}
$("duplicate").onclick = () => insert(true);
$("remove").onclick = () => edit(() => {
  sprite.frames.splice(index,1);
  index = Math.min(index,sprite.frames.length-1);
});
function recolor(value) {
  if (!/^#[a-f0-9]{6}$/i.test(value)) {
    toast("색은 #12AB34 형식으로 입력하세요.");
    return selectColor(color);
  }
  if (value.toLowerCase() !== sprite.palette[color].toLowerCase())
    edit(() => sprite.palette[color] = value.toLowerCase());
}
$("add-color").onclick = () => {
  const slot = [...symbols].find(k => !(k in sprite.palette));
  if (!slot) return;
  edit(() => {
    color = slot;
    sprite.palette[color] = "#80f0c4";
  });
  $("palette").querySelector('[aria-pressed=true]').scrollIntoView({block:"nearest"});
  selectTool("pen");
  $("color").click();
};
$("change").onclick = () => $("color").click();
$("color").onchange = e => recolor(e.target.value);
$("hex").onchange = e => recolor(e.target.value.trim());
for (const id of ["hex","ms"])
  $(id).onkeydown = e => { if (e.key === "Enter") e.target.blur(); };

all("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());
$("help").onclick = () => $("guide").showModal();
$("copy-prompt").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("prompt").textContent);
    $("copy-prompt").replaceChildren(icon("copy"), "복사 완료");
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("prompt"));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    $("copy-prompt").textContent = "선택된 문장을 복사하세요";
  }
};
$("create").onclick = () => $("new").showModal();
$("new-form").onsubmit = e => {
  e.preventDefault();
  $("new").close();
  load({
    name:$("name").value, palette:structuredClone(sprite.palette),
    frames:[{ms:120,rows:Array(+$("height").value).fill(".".repeat(+$("width").value))}]
  });
};
$("open").onclick = () => $("file").click();
$("file").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 8*1024*1024) throw Error("8MB 이하의 편집 원본 JSON을 선택하세요.");
    load(JSON.parse(await file.text()));
  } catch (error) {
    toast(error instanceof SyntaxError ? "올바른 JSON 파일을 선택하세요." : error.message);
  }
};
$("export").onclick = () => {
  play(false);
  $("summary").textContent = sprite.name + "  ·  " + width + " × " + height + " px  ·  " + sprite.frames.length + " 프레임";
  $("save").showModal();
};
function download(blob, suffix, name = sprite.name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = portableName(name) + suffix;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
all("[data-save]").forEach(b => b.onclick = async () => {
  const type = b.dataset.save;
  $("save").close();
  try {
    if (type === "game") {
      const doc = structuredClone(sprite);
      download(await gamePackage(doc), "-game.zip",doc.name);
    } else if (type === "json") {
      const data = JSON.stringify(sprite,null,2) + "\n";
      download(new Blob([data],{type:"application/json"}), ".sprite.json");
      saved = JSON.stringify(sprite);
    } else if (type === "gif") {
      download(new Blob([encodeGIF(sprite,8)],{type:"image/gif"}), ".gif");
    } else {
      const frames = type === "sheet" ? sprite.frames : [frame()];
      const png = canvas();
      png.width = width*frames.length;
      png.height = height;
      const ctx = png.getContext("2d");
      frames.forEach((f,i) => paint(ctx,f.rows,sprite.palette,i*width));
      const frameName = "-" + two(index) + ".png";
      const blob = await new Promise(resolve => png.toBlob(resolve));
      if (!blob) throw Error("PNG 파일을 생성하지 못했습니다.");
      download(blob,type === "sheet" ? ".png" : frameName);
    }
  } catch (error) { toast(error.message); }
});
window.addEventListener("beforeunload", e => {
  if (dirty()) { e.preventDefault(); e.returnValue = true; }
});
document.addEventListener("keydown", e => {
  if ($("pixels").hidden || document.querySelector("dialog[open]") || e.target.matches("input,select") || stroke) return;
  const key = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey) {
    if (key === "z") { e.preventDefault(); $(e.shiftKey ? "redo" : "undo").click(); }
    return;
  }
  if (e.altKey) return;
  const tools = {b:"pen",e:"eraser",f:"bucket",i:"pick"};
  const buttons = {g:"grid",o:"onion",d:"duplicate"," ":"play"};
  if (key in tools) selectTool(tools[key]);
  else if (key in buttons) { e.preventDefault(); if (!e.repeat) $(buttons[key]).click(); }
  else if (key === "arrowleft" || key === "arrowright") {
    e.preventDefault();
    play(false);
    choose(index + (key === "arrowleft" ? -1 : 1),true);
  }
});

// A tiny stage for checking contrast. It is never composited into the export.
function night() {
  const ctx = $("scenery").getContext("2d");
  const rect = (color,x,y,w,h) => {ctx.fillStyle = color; ctx.fillRect(x,y,w,h);};
  ["#302e65","#42387d","#594898","#7250af","#905db4","#ad70bc","#cd87bc","#f5aabe","#ffc89e"].forEach((c,i) => rect(c,0,i*5,100,5));
  for (const [x,y] of [[8,19],[23,9],[76,17],[90,6],[67,12],[15,24],[31,17]]) {
    rect("#ffefa4",x,y-1,1,3);
    rect("#fffad4",x-1,y,3,1);
  }
  for (let x=0;x<100;x++) {
    const y = Math.round(33 - Math.sin(x*.19)*4 + Math.cos(x*.4)*1.7);
    rect("#65529d",x,y,1,52-y);
    rect("#413c70",x,Math.round(39-Math.sin(x*.16)*5),1,18);
  }
  for (const [x,h] of [[2,27],[13,17],[20,11],[75,10],[85,21],[94,28],[99,16]]) {
    for (let i=0;i<h;i++) {
      const r = Math.floor(i*.27) - (i%6===0 ? 1 : 0);
      rect("#252747",x-r,49-h+i,1+2*r,1);
    }
  }
  rect("#78d9a4",0,49,100,2);
  rect("#378c7c",0,51,100,3);
  rect("#255264",0,54,100,2);
  rect("#1d243d",0,56,100,4);
  for (let i=0;i<36;i++) rect("#5abd8c",(i*17)%100,47+i%3,1,4);
  for (const x of [5,16,80,92]) rect("#ffd686",x,46,2,2);
}
$("backdrop").onclick = () => {
  const scene = $("scene");
  if (scene.className === "dark") scene.removeAttribute("class");
  else scene.className = scene.className === "light" ? "dark" : "light";
};
night();
drawing.onpointerleave();
load(samples[0],0);
new ResizeObserver(fit).observe($("field"));
requestAnimationFrame(tick);
