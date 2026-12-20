"use strict";

(() => {
  const brief = $("brief");
  const run = $("generate");
  // dotmint:local
  const ai = $("ai-mode");
  const dialog = $("waiting");
  let online = false;
  function useAI(enabled) {
    online = enabled;
    pressed(ai,enabled);
    pressed($("offline-mode"),!enabled);
    $("mode").textContent = enabled ? "AI 자유 생성" : "오프라인";
    brief.placeholder = enabled ? "새로 그리고 싶은 캐릭터와 동작을 설명해 주세요" :
      "어떤 장면을 그릴까요?  예) 기사가 도깨비에게 3단 콤보 공격";
    $("modes").close();
    $("notice").hidden = true;
    brief.focus();
  }
  $("engine").onclick = async () => {
    $("modes").showModal();
    if (location.hostname !== "127.0.0.1" || location.pathname !== "/") return;
    try {
      const res = await fetch("/api/status",{cache:"no-store",redirect:"error"});
      ai.disabled = !res.ok || (await res.json()).enabled !== true;
      $("connection").textContent = ai.disabled ? "서버에 OPENAI_API_KEY를 설정하고 다시 실행해 주세요." :
        "로컬 서버 연결됨 · AI 자유 생성을 선택하면 프롬프트만 전송합니다. 현재 작업 파일은 보내지 않습니다.";
    } catch {
      ai.disabled = true;
      $("connection").textContent = "AI 서버에 연결하지 못했어요. 로컬 서버를 확인해 주세요.";
    }
  };
  ai.onclick = () => useAI(true);
  $("offline-mode").onclick = () => useAI(false);
  /* dotmint:public
  $("engine").onclick = () => $("modes").showModal();
  dotmint:end */
  const ideas = [
    ["검술","기사가 도깨비에게 3단 콤보 공격",21],
    ["점프","보라색 토끼가 왼쪽으로 점프하며 별빛을 뿌려",6],
    ["마법","도깨비가 화염구를 발사해",8],
    ["달리기","여우가 오른쪽으로 빠르게 달려",3],
    ["방어","기사가 방패로 화살을 막아",5],
    ["이펙트","파란 번개가 내리치는 장면",4],
    ["아이템","황금 동전이 반짝이며 회전해",1],
    ["원거리 공격","궁수가 화살을 쏘는 모션 16프레임",8]
  ];
  $("ideas").onclick = () => {
    const menu = $("ideas-menu");
    menu.showModal();
    if ($("suggestions").children.length) return;
    for (const [name,prompt,pose] of ideas) {
      const pick = button(prompt, () => {
        menu.close();
        brief.value = prompt;
        $("notice").hidden = true;
        brief.focus();
      });
      const art = canvas(), label = document.createElement("span");
      const category = document.createElement("small");
      category.textContent = name;
      label.append(category,prompt);
      pick.append(art,label);
      $("suggestions").append(pick);
      localSprites.generate(prompt).then(doc => {
        draw(art,doc.frames[pose%doc.frames.length].rows,doc.palette);
      }).catch(() => art.hidden = true);
    }
  };

  // dotmint:local
  async function askServer(prompt) {
    const controller = new AbortController();
    dialog.onclose = () => controller.abort();
    dialog.showModal();
    const timer = setTimeout(() => controller.abort(),100000);
    try {
      const res = await fetch("/api/generate",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt}),signal:controller.signal,redirect:"error"
      });
      const data = await res.json();
      if (!dialog.open) return;
      if (!res.ok) throw Error(data.error || "AI 생성에 실패했어요. 잠시 후 다시 시도하세요.");
      return data;
    } catch (error) {
      if (!dialog.open) return;
      if (error instanceof TypeError || error instanceof SyntaxError || controller.signal.aborted)
        throw Error("로컬 서버 응답을 확인하지 못했어요. 연결을 확인한 뒤 다시 시도하세요.");
      throw error;
    } finally {
      clearTimeout(timer);
      dialog.onclose = null;
      dialog.close();
    }
  }

  // dotmint:end
  brief.oninput = () => $("notice").hidden = true;
  brief.onkeydown = e => {
    if (e.key==="Enter" && e.isComposing) e.preventDefault();
  };
  $("composer").onsubmit = async event => {
    event.preventDefault();
    if (run.disabled || stroke) return;
    const prompt = brief.value.trim();
    if (!prompt) {
      brief.focus();
      $("notice").textContent = "원하는 소재와 동작을 적어 주세요. 예시를 눌러 문장을 고를 수도 있어요.";
      $("notice").hidden = false;
      return;
    }
    run.disabled = true;
    $("notice").hidden = true;
    const start = sprite;
    const before = JSON.stringify(sprite);
    try {
      // dotmint:local
      const result = online ? await askServer(prompt) : await localSprites.generate(prompt,sprite);
      /* dotmint:public
      const result = await localSprites.generate(prompt,sprite);
      dotmint:end */
      if (!result) return;
      if (start !== sprite || stroke || before !== JSON.stringify(sprite))
        throw Error("작업이 바뀌어 새 그림을 적용하지 않았어요. 다시 생성해 주세요.");
      load(result,-1,true);
      brief.blur();
      toast("생성 완료 · " + result.frames.length + "프레임  /  실행 취소로 이전 작업 복원");
    } catch (error) {
      $("notice").textContent = error.message;
      $("notice").hidden = false;
      brief.focus();
    } finally {
      run.disabled = false;
    }
  };
})();
