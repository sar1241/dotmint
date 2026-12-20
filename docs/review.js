// Compare actual colours, including the last-to-first transition. Intentional
// impacts and jump arcs can be outliers, so let the artist decide what to edit.
function reviewMotion(doc) {
  const frames = doc.frames, last = frames.length-1;
  const metrics = frames.map(({rows},i) => {
    let changed=0, bottom=-1, edge=false;
    const prev = frames[(i+last)%frames.length].rows;
    rows.forEach((row,y) => {
      for (let x=0;x<row.length;x++) {
        if (doc.palette[row[x]]!==doc.palette[prev[y][x]]) changed++;
        if (row[x]===".") continue;
        bottom=y;
        if (x===0 || x===row.length-1 || y===0 || y===rows.length-1) edge=true;
      }
    });
    return {changed,bottom,edge};
  });
  const delta = metrics.slice(1).map(m=>m.changed).sort((a,b)=>a-b);
  const median = delta[Math.floor(delta.length/2)] || 0;
  return {metrics,median};
}

$("audit").onclick = () => {
  play(false);
  const {metrics,median} = reviewMotion(sprite);
  const first = metrics[0].changed;
  const frames = sprite.frames;
  const edge = metrics.filter(m=>m.edge).length;
  const empty = metrics.filter(m=>m.bottom<0).length;
  const pos = metrics.map(m=>m.bottom).filter(y=>y>=0);
  const max = Math.max(1,...metrics.map(m=>m.changed));
  const baseline = pos.length ? Math.min(...pos)+"–"+Math.max(...pos) : "—";
  const notes = [];
  if (edge) notes.push("테두리에 닿는 장면이 "+edge+"장 있어요. 그림이 잘렸는지 확인하세요.");
  if (empty) notes.push("빈 프레임이 "+empty+"장 있어요.");
  if (frames.length>2 && first>median*2.5 && first>4)
    notes.push("마지막에서 첫 장으로 넘어갈 때 변화가 커요. 반복 동작이라면 연결을 확인하세요.");
  $("checks").textContent = notes.join(" ") || "프레임을 선택하면 해당 장면을 편집할 수 있어요.";
  $("seam").textContent = "끝 → 처음  "+first+" px  ·  변화량 중앙값  "+median+" px  ·  최하단 Y  "+baseline;
  $("compare").replaceChildren(...frames.map(({rows,ms},i)=>{
    const {bottom,edge,changed}=metrics[i];
    const pick = button((i+1)+"번 프레임 편집",()=>{
      $("audit-window").close();
      choose(i,true);
    });
    const art=canvas();
    draw(art,rows,sprite.palette);
    const bar=document.createElement("span");
    bar.style.width=(100*changed/max)+"%";
    if (edge || bottom<0) pick.classList.add("flagged");
    const info=document.createElement("small");
    info.textContent="Y "+(bottom<0?"–":bottom)+" · Δ "+changed;
    pick.append(two(i+1)+" · "+ms+"ms",art,bar,info);
    return pick;
  }));
  $("audit-window").showModal();
  $("audit-window").scrollTop=0;
};
