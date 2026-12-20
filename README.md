# Dotmint · 도트 모션 스튜디오

[편집기 바로 열기](https://sar1241.github.io/dotmint/) · [자동 검사 및 배포 기록](https://github.com/sar1241/dotmint/actions/workflows/pages.yml)

**[코드와 문서 MIT](LICENSE) · [기본 그림과 애니메이션 CC0 1.0](ASSETS.md)**
기본 그림과 동작을 출처 표시 없이 상업용 게임에 사용할 수 있습니다. 직접 만든 부분과 불러온 자료에는 이 조건이 자동 적용되지 않습니다. 편집기 코드의 사본이나 주요 부분을 배포할 때는 MIT 저작권 및 허가 문구를 유지하세요.

다섯 캐릭터가 각자의 골격과 발놀림으로 움직입니다. 편집기에서 동작을 나란히 비교하고 관절, 무기, 타격 범위를 수정한 뒤 게임에 쓸 파일을 받으세요. 모션 스튜디오는 설치나 API 키 없이 오프라인에서 작동합니다.

![위쪽은 기사와 도깨비, 아래쪽은 도적과 해골, 파수꾼의 전용기](examples/character-specials.gif)

| 캐릭터 | 전용기 | 추천 장비와 동작 | 시간 |
|---|---|---|---:|
| 황혼 기사 | 반월 반격 | 장검으로 받아 낸 뒤 뒷발로 밀어 올려베기 | 1.93초 |
| 산도깨비 | 산울림 강타 | 넓게 딛고 뛰어올라 착지 직전에 망치 내려찍기 | 2.45초 |
| 밤의 도적 | 그믐 베기 | 단검을 뒤로 감췄다가 낮게 돌진해 베고 솟아오르며 한 번 더 베기 | 1.24초 |
| 해골 전사 | 쌍월 수확 | 도약 중 접은 다리 밑으로 도끼를 돌려 두 번 베기 | 1.83초 |
| 숲의 파수꾼 | 솔잎 삼연격 | 발을 바꿔 디디며 상단·하단·중단으로 창 찌르기 | 1.61초 |

전용기는 각각 28장입니다. 표의 시간은 추천 장비, 1배속 기준입니다. 비교 GIF에서는 10ms 간격으로 겹치는 전환을 묶고 가장 긴 동작이 끝난 뒤 260ms 기다립니다. 게임용 파일에는 개별 프레임 시간을 그대로 기록합니다.

### 같은 장검으로 움직임 비교하기

![기사, 해골, 도깨비, 도적, 파수꾼의 서로 다른 점프](examples/character-jumps.gif)

왼쪽부터 기사, 해골, 도깨비, 도적, 파수꾼입니다. 같은 무기와 바닥을 쓰고 이펙트를 껐습니다. 무릎을 접는 높이와 착지 후 자세를 회복하는 시간을 비교해 보세요. [같은 조건의 3단 콤보](examples/character-combos.gif)도 볼 수 있습니다.

## 바로 시작하기

프로젝트 ZIP을 풀고 [docs/index.html](docs/index.html)을 브라우저에서 여세요. 폴더를 함께 보관해야 합니다. 한 파일로 쓰려면 `python3 tools/build.py`로 만든 `dist/Dotmint.html`을 여세요.

![황혼 기사의 전용기와 관절 연결을 보여 주는 모션 스튜디오](examples/motion-studio.png)

1. **전용기**가 선택된 상태에서 캐릭터를 바꿔 보세요. **골격**을 켜면 머리와 골반, 양쪽 어깨·팔꿈치·손, 고관절·무릎·발목이 보입니다. 스페이스로 재생과 정지, ← →로 한 장씩 이동합니다.
2. **동작 비교**를 열면 현재 조합, 다른 체형 4종, 같은 캐릭터의 다른 무기를 함께 봅니다. **다섯 명 같은 무기**를 켜면 첫 다섯 칸에 현재 무기가 적용됩니다. **같은 프레임**으로 자세를 대조하고, 체크를 풀면 실제 타이밍을 비교합니다. **실루엣만**으로 배경과 효과를 숨길 수 있습니다.
3. 캐릭터를 바꾸면 추천 장비가 따라옵니다. **장비와 색상 유지**를 켜면 같은 무기와 옷으로 바꿔 볼 수 있습니다. 갑옷과 망토, 금속과 천의 색, 검기 색과 강도, 좌우 방향, 속도(0.5~2배)를 조절하세요.
4. **자세 편집**에서 머리·양손·골반·양쪽 발목의 점을 드래그해 최대 5px 옮기고 무기 각도와 기본 시간(ms)을 고칩니다. 팔꿈치와 무릎은 캐릭터의 뼈 길이에 맞춰 움직입니다. 프레임별 기본 시간에 전체 속도가 적용됩니다. **판정 편집**에서 직사각형을 그리면 해당 장에 공격 판정을 추가하거나 바꿉니다. 주황색 점은 판정이 있는 장, 민트색 점은 편집한 장입니다.
5. **모션 설정과 편집 내역**으로 `.motion.json`을 저장합니다. **모션 열기**에서 이어 작업하세요. Ctrl/⌘+Z로 실행을 취소하고 Shift를 함께 누르면 다시 실행합니다. **도트 편집기로 보내기**는 현재 동작의 픽셀 복사본을 만듭니다. 복사본에서 그린 픽셀은 모션 설정에 반영되지 않습니다.

같은 체형 안에서는 무기를 교체해도 자세와 타격 범위 수정을 유지합니다. 다른 체형으로 전환하면 그 캐릭터의 수정 내역을 사용합니다.

**이전 파일**을 열면 1버전의 공통 골격과 동작을 그대로 재생합니다. **전용 골격으로 전환**을 누르면 현재 캐릭터의 동작별 수정값을 옮깁니다. 자세와 사거리가 달라지므로 직접 그린 판정은 다시 확인하세요. 전환은 실행 취소할 수 있습니다. 새로 저장한 2버전 파일은 최신 편집기에서 여세요.

### 게임에 적용하기

**공유와 백업** — 게임용 ZIP은 각 폴더에 해당 캐릭터와 동작의 편집값만 담습니다. 편집용 원본도 들어가므로 그림만 공유할 때는 PNG 또는 GIF를 선택하세요. 여러 캐릭터의 편집 내역을 모두 보관하려면 **모션 설정과 편집 내역**을 별도로 저장하세요.

- **내보내기 → 게임용 묶음**에는 96×64px 단위의 투명 PNG 시트, Aseprite 배열 형식의 JSON, Godot 4 SpriteFrames(`.tres`), 편집용 `.motion.json`과 `.sprite.json`이 들어 있습니다. 배경과 바닥 그림자는 미리보기 전용입니다.
- **일괄 생성 → 캐릭터 5명 × 동작 8개**로 추천 장비를 착용한 40개 동작을 받습니다. 현재 속도·방향·효과 강도와 각 캐릭터의 수정 내역을 적용합니다. 한 캐릭터의 대기·걷기·달리기·점프·단일 공격·3단 콤보·피격·전용기만 받거나, 한 동작을 장비와 배색 조합 최대 100개에 적용할 수도 있습니다. `manifest.json`에 각 폴더의 파일 경로와 재생 시간이 있습니다.
- Godot 4에서는 PNG와 `.tres`를 같은 폴더에 두고 AnimatedSprite2D의 Sprite Frames에 연결하세요. Centered를 끄고 Offset에 `.motion.json`의 pivot 값에 음수를 취해 넣습니다. 대기·걷기·달리기는 반복 재생됩니다.
- 시트 JSON의 `meta.dotmint.hits`는 0부터 센 프레임 번호와 시작 시각(ms), 범위(x, y, w, h)를 담습니다. `sockets`는 프레임별 손잡이 위치(x, y)와 각도(도)입니다. 좌상단 원점, 오른쪽 +x, 아래 +y입니다. 충돌 처리는 게임 코드에서 연결하세요.
- 2버전 `.motion.json`의 `skeleton.joints`와 시트 JSON의 `meta.dotmint.skeleton.joints`는 프레임별 관절 위치입니다. 각 관절의 [x, y]는 좌우 반전과 수정을 모두 반영한 96×64px 프레임 안의 픽셀 좌표입니다. `bones`에는 각 체형의 기본 길이와 부착 위치를 기록합니다. Godot의 `.tres`는 이미지 시트를 재생하는 SpriteFrames입니다.

**현재 범위**는 내장 체형 5종과 무기 5종, 갑옷과 망토 각 3종입니다. 임의의 PNG를 관절로 자동 분리하는 기능은 없습니다. 자동 판정은 무기 끝을 둘러싼 사각형입니다. 직접 그린 판정은 다른 장비에도 같은 위치로 복사되므로 사거리를 확인하세요. 게임에서 재생 크기와 배경 대비, 연계 타이밍을 확인한 뒤 사용하세요.

## 도트 편집과 Codex 스킬

상단 **도트 편집**에서 프롬프트 입력, 자유 그리기, 기존 `.sprite.json` 편집을 할 수 있습니다. 별도로 설치하는 Codex 스킬은 캐릭터와 움직임을 설명하면 프레임을 그리고 반복 구간을 확인한 뒤 투명 PNG 시트와 GIF를 만듭니다.

![달빛 숲을 배경으로 움직이는 네 가지 도트 스프라이트](examples/dotmint.gif)

| 기사의 걸음 | 버섯 고양이의 호흡 | 새싹 정령의 부유 | 물약의 기포 |
|:---:|:---:|:---:|:---:|
| ![걷기](examples/knight.gif) | ![호흡](examples/shroomcat.gif) | ![부유](examples/sprout.gif) | ![기포](examples/potion.gif) |
| [880 ms](skills/pixel-sprite/assets/knight.json) | [1,630 ms](skills/pixel-sprite/assets/shroomcat.json) | [910 ms](skills/pixel-sprite/assets/sprout.json) | [1,120 ms](skills/pixel-sprite/assets/potion.json) |

네 예제는 모두 24×24 픽셀, 8프레임입니다. 시간을 누르면 편집 원본이 열립니다. 달빛 숲 배너는 네 동작을 하나의 반복 구간에 맞추기 위해 재생 속도를 조금씩 조정했습니다.

## 문장으로 그리기

![편집기에서 만든 기사 방어, 토끼 점프, 궁수 사격, 여우 달리기, 마법사와 로봇의 공격](examples/prompt-showcase.gif)

**프롬프트를 입력하고 생성**을 누르세요. **예시**에서 문장을 고른 다음 원하는 부분만 바꿔도 됩니다. 새 동작을 생성한 후에도 실행 취소로 기존 그림과 프레임을 되살릴 수 있습니다.

| 입력해 볼 문장 | 동작 |
|---|---|
| 기사가 도깨비에게 3단 콤보 공격 | 기사 공격과 몬스터 피격을 동기화한 70장 |
| 기사가 방패로 화살을 막아 | 방패를 들어 화살을 튕기고 복귀 |
| 도깨비가 화염구 발사 | 충전과 발사, 반동 |
| 보라색 토끼가 왼쪽으로 점프하며 별빛을 뿌려 16프레임 2초 | 몸 색, 방향, 효과, 장수, 시간 함께 지정 |
| 궁수가 화살을 쏘는 모션 16프레임 | 활을 당겼다가 놓는 자세 |
| 눈 내리는 나무 | 나무와 눈송이 효과를 한 격자에 합성 |
| 현재 그림을 2배 빠르게 | 열린 작업의 프레임 시간을 절반으로 변경 |

**오프라인**이 기본입니다. 브라우저 안에서 한국어와 영어 표현을 인식해 직접 그린 포즈, 동작별 그리기 코드, 효과를 조합합니다. 동물과 몬스터, 판타지 직업, 보물 상자와 동전, 날씨와 마법 등 60여 가지 소재를 다룹니다. 기사 콤보와 도깨비 피격처럼 전용 동작도 있습니다. 소재마다 가능한 동작이 다르고, 인식한 일부 표현만 반영될 수 있습니다. 같은 입력은 같은 결과를 만듭니다.

**AI 자유 생성**은 새로운 소재를 문장으로 그릴 때 선택하세요. 프로젝트 폴더와 Python 3.11 이상, 별도 OpenAI API 키가 필요합니다. 키는 서버 환경변수 `OPENAI_API_KEY`에 넣고 아래 명령을 한 번 실행합니다. 브라우저 입력창이나 코드에 키를 붙여 넣지 마세요.

```sh
python3 tools/serve.py
```

[로컬 편집기](http://127.0.0.1:8765/)에서 **오프라인 → AI 자유 생성**을 선택합니다. API에는 생성할 문장만 전송하며 현재 캔버스와 파일은 포함하지 않습니다. API를 사용할 때마다 요금이 발생할 수 있습니다. 서버는 이 컴퓨터에서만 접속할 수 있으며 로컬 프로세스를 별도로 인증하지 않습니다. 다른 사용자가 함께 쓰는 컴퓨터에서는 API 키를 연결하지 마세요. 기본 모델은 `gpt-4.1-mini`이고 `OPENAI_MODEL`로 구조화된 출력을 지원하는 모델을 지정할 수 있습니다. 종료하려면 터미널에서 Ctrl+C를 누르세요.

AI 모드는 기본적으로 24×24 픽셀, 8장으로 요청합니다. 큰 장면에는 응답 길이 제한이 있으므로 짧은 동작부터 시도하세요. 원본 형식 검증에 실패하면 편집 중인 그림은 그대로 유지됩니다.

## 게임용으로 다듬고 저장하기

![도트민트에서 기사가 도깨비에게 3단 콤보 공격을 하는 장면](examples/studio.png)

1. **Space**로 멈추고 ← →로 넘기세요. **O**로 이전 자세를 겹쳐 볼 수 있습니다. 0.25×와 0.5×는 미리보기 속도만 조절합니다.
2. **동작 검사**에서 각 프레임의 최하단 Y, 직전 장과 달라진 픽셀 수, 빈 장과 가장자리 접촉, 마지막과 첫 장의 차이를 살펴보세요. 카드를 누르면 해당 프레임으로 이동합니다. Y는 효과와 소품을 포함하므로 접지 여부는 발 위치를 직접 확인하세요.
3. 연필 **B**, 지우개 **E**, 채우기 **F**, 스포이트 **I**, 격자 **G**로 그립니다. **D**는 복제, Ctrl+Z 또는 ⌘Z는 실행 취소입니다. 프레임 시간은 10ms 단위로 조절합니다.
4. **내보내기 → 게임용 묶음**을 선택하면 투명 PNG 시트, Aseprite 배열 형식의 영역과 프레임 시간 JSON, 편집 원본 `.sprite.json`, 사용법을 ZIP에 담습니다. 편집기에서 다시 열 때는 `.sprite.json`을 고르세요. GIF와 개별 PNG도 저장할 수 있습니다.

게임에서는 원본 크기로 먼저 보고, 픽셀 확대 필터를 Nearest 또는 Point로 설정하세요. 발이 고정되는 구간, 반복 연결, 어둡고 밝은 배경에서의 가독성을 확인하세요. 시트는 한 줄에 최대 8칸이며 모든 포즈에 같은 크기와 기준점을 씁니다. 공격은 마지막 장에서 대기 동작으로 연결할 수 있습니다. 자동 검사는 미술 품질과 라이선스를 보증하지 않습니다.

## Codex에서 시작하기

저장소를 읽을 수 있는 환경에서 Codex에 아래 문장을 입력하세요.

```text
$skill-installer https://github.com/sar1241/dotmint/tree/main/skills/pixel-sprite 에 있는 스킬을 설치해 줘.
```

또는 저장소를 복제한 뒤 [skills/pixel-sprite](skills/pixel-sprite) 폴더를 통째로 개인 스킬 경로 `~/.agents/skills/pixel-sprite`에 복사하세요. 특정 프로젝트에서만 쓸 때는 프로젝트의 `.agents/skills/pixel-sprite`에 넣습니다. 새로 설치한 스킬이 보이지 않으면 Codex를 재시작하세요.

**예시 요청**

```text
$pixel-sprite 노란 우비를 입은 개구리가 오른쪽으로 걷는 24×24 도트 애니메이션을 8장으로 그려줘.
발이 닿을 때 무릎을 굽히고 후드는 한 박자 늦게 흔들려야 해.
반복 구간을 확인하고 PNG 시트, GIF, 편집 원본 JSON으로 줘.
```

![노란 우비를 입고 걷는 개구리](examples/puddle/puddle.gif)

위 요청으로 만든 **우비 개구리**입니다. 발이 체중을 받는 순간은 110ms, 땅을 밀고 올라가는 순간은 90ms 동안 보여 줍니다. 후드 끝은 머리보다 한 프레임 늦게 움직입니다. 8장의 총 재생 시간은 0.8초입니다.

[편집 원본](examples/puddle/puddle.sprite.json) · [투명 시트](examples/puddle/puddle.png) · [게임용 좌표와 시간](examples/puddle/puddle.json) · [개별 PNG](examples/puddle/frames) · [검토 이미지](examples/puddle/puddle-review.png)

다시 손볼 때는 편집 원본을 첨부하고 바꾸고 싶은 동작을 지정하세요.

```text
$pixel-sprite 첨부한 .sprite.json에서 발을 딛기 직전 자세를 한 장 더 그려줘.
첫 발이 땅에 닿는 위치를 유지하고 발을 딛는 순간 후드 끝만 조금 더 움직이게 해줘.
```

## 걷는 모습을 확인하는 법

기사의 발이 바닥에 닿는 1·5장, 체중을 받는 2·6장, 발이 교차하는 3·7장, 몸이 올라가는 4·8장을 비교해 보세요. 망토 끝은 몸보다 한 장 늦게 내려옵니다. 바닥은 y=22이고 지지하는 발은 110ms마다 2px 뒤로 이동합니다. 게임에서 캐릭터를 오른쪽으로 초당 약 18.18px 이동시키면 발이 바닥을 딛는 구간과 맞습니다.

![기사의 8개 포즈와 직전 프레임 대비 변화량](examples/knight-review.png)

민트색은 새로 생긴 픽셀, 주황색은 사라진 픽셀, 노란색은 색이 바뀐 픽셀입니다. 첫 칸은 마지막에서 첫 장으로 돌아가는 순간입니다. 변화량이 크면 살펴볼 위치를 알려 줍니다. 실제 리듬은 재생하면서 판단하세요. [동작별 포즈와 타이밍](skills/pixel-sprite/references/motion.md)에서 달리기, 점프, 타격도 확인할 수 있습니다.

## 터미널에서 렌더링하기

캐릭터와 포즈는 Codex가 그립니다. Python 스크립트는 완성된 문자 격자를 이미지로 바꾸고 비교합니다. 별도 이미지 API는 필요 없습니다. 저장소 루트에서 Python 3.11 이상과 Pillow를 사용합니다.

```sh
python3 -m venv .venv
. .venv/bin/activate
S=skills/pixel-sprite
python3 -m pip install -r "$S/requirements.txt"
python3 "$S/scripts/render.py" "$S/assets/knight.json" --check
python3 "$S/scripts/render.py" "$S/assets/knight.json" --out out/knight --scale 8
python3 "$S/scripts/review.py" "$S/assets/knight.json" --out out/knight
```

| `out/knight/` 결과 | 쓰임 |
|---|---|
| `knight.png` | 192×24px 가로 시트. `--columns 4`를 쓰면 96×48px로 배치 |
| `frames/knight-00.png` 등 | 프레임별 24×24px 투명 PNG |
| `knight.json` | 시트 왼쪽 위 기준 영역 `x, y, w, h`와 표시 시간 `ms`를 담은 게임용 데이터 |
| `knight.gif` | 8배 확대 반복 미리보기. `--scale`은 GIF에만 적용 |
| `knight-review.png` | 포즈별 시간과 이전 포즈에서 달라진 픽셀 비교 |

게임에 넣을 땐 텍스처 필터를 nearest로 설정하고 프레임마다 지정된 시간을 적용하세요. [SKILL.md](skills/pixel-sprite/SKILL.md)에 편집 원본 형식과 작업 절차가 있습니다.

## 개발 및 테스트

캐릭터별 골격과 동작은 [기사](docs/knight.js) · [해골](docs/skeleton.js) · [파수꾼](docs/ranger.js) · [도깨비](docs/oni.js) · [도적](docs/rogue.js) 파일에 있습니다. `docs/rigs.js`가 관절을 계산하고 `docs/rigbody.js`와 `docs/weapons.js`가 신체와 무기를 그립니다. `docs/motion.js`가 시간, 장비 보정과 판정 좌표를 계산합니다. `docs/tracks.js`는 이전 프로젝트 재생용입니다.

도트 편집기에서 문장으로 불러오는 일부 원본 동작은 `docs/poses.js`에 gzip으로 압축한 JSON입니다. 동작을 교체하려면 `knight-slash`, `knight-combo`, `duel`, `goblin-hit`, `puddle`의 편집 원본 5개 경로를 `python3 tools/pack.py` 뒤에 나열하고 다시 빌드하세요. 테스트는 API를 호출하지 않습니다.

```sh
python3 tools/build.py
python3 tools/showcase.py
python3 -m unittest discover -s tests -v
```

`tools/build.py`는 예제 격자를 검증해 `docs/samples.js`를 갱신하고, 한 파일로 열 수 있는 `dist/Dotmint.html`을 만듭니다. `tools/showcase.py`는 소개 배너를 다시 그립니다. 예제를 수정하면 해당 GIF와 검토 이미지도 위의 렌더링 명령으로 갱신하세요.

모션 엔진과 브라우저 GIF 인코더 테스트에는 Node.js 18 이상이 필요합니다. 편집기 동작 테스트를 실행하려면 가상환경에서 `python3 -m pip install playwright` 후 `python3 -m playwright install chromium`을 실행하세요. 해당 도구가 없으면 관련 테스트는 건너뜁니다.

### 커밋 전 개인정보 검사

저장소를 새로 복제했다면 커밋에 사용할 Python 3 환경에서 한 번 실행하세요. [GitHub 이메일 설정](https://github.com/settings/emails)에서 본인의 비공개용 주소를 복사해 마지막 줄의 따옴표 안에 넣으세요. 이미 Git에서 해당 주소를 쓴다면 마지막 줄은 생략합니다.

```sh
python3 -m pip install -r skills/pixel-sprite/requirements.txt
python3 tools/install_hooks.py
git config --local user.email "GitHub에서 복사한 비공개용 주소"
```

설치 프로그램은 이 저장소에만 [Git 훅](.githooks)을 연결합니다. 기존 훅이 있으면 덮어쓰지 않고 중단합니다. Gitleaks가 없으면 지원하는 환경에서 공식 배포 파일을 내려받아 SHA-256을 확인한 뒤 Git 내부 폴더에 설치합니다.

- 커밋할 때 [검사 도구](tools/check_commit.py)가 Git에 추가한 파일 내용과 경로, PNG·GIF 메타데이터, 커밋 메시지, 작성자와 커미터 정보를 로컬에서 확인합니다. 일부 변경만 추가한 경우에도 실제 커밋될 버전을 검사합니다.
- 이메일, 휴대전화 번호, 주민등록번호, API 키와 토큰 등의 패턴이나 `.env` 같은 비공개 설정 파일이 발견되면 커밋을 중단합니다. 작성자와 커미터의 이메일은 GitHub의 `users.noreply.github.com` 주소만 허용합니다. 검사 도구가 실행되지 않아도 커밋을 중단합니다.
- 차단되면 `git diff --cached`로 확인한 뒤 민감한 내용을 지우고 다시 `git add` 하세요. 개인 설정 파일은 `git restore --staged -- 파일명`으로 커밋 대상에서 제외하세요.

GitHub 웹 편집, 훅을 설치하지 않은 복제본, `--no-verify`로 훅을 건너뛴 커밋에는 로컬 검사가 적용되지 않습니다. GitHub Actions가 PR과 푸시의 신규 커밋마다 작성자·커미터의 이름과 이메일, 커밋 메시지를 점검합니다. GitHub 시스템 커미터와 GitHub Actions·Dependabot의 비공개용 봇 주소도 지원합니다. 전체 이력을 직접 검사하려면 전체 복제본에서 `python3 tools/check_commit.py --history HEAD`를 실행하세요.

### 의존성과 저장소 보호

- [Dependabot](.github/dependabot.yml)이 매주 GitHub Actions와 두 Python 의존성 목록의 업데이트 PR을 확인합니다. [별도 보안 검사](.github/workflows/dependencies.yml)는 매일 한국 시간 12시 23분에 실행하도록 예약되어 있습니다. 배포 전에도 PyPI의 보안 공지, 배포 철회, 고정된 해시를 검사합니다. 직접 의존성을 추가할 때는 [검사 대상](tools/check_dependencies.py)도 갱신하세요.
- [저장소 관리 설정](.github/rulesets)은 GitHub에 한 번 적용해야 합니다. `main`에는 PR과 최신 `check` 성공이 필요하며, `gh-pages`에는 검사한 HTML과 일치할 때 발행하는 `dotmint-pages-artifact` 성공 상태가 필요합니다. 두 브랜치 모두 삭제와 강제 푸시를 제한합니다.
- 원본 저장소 관리자는 최초 배포 성공 후 관리 권한으로 인증된 GitHub CLI 환경에서 `python3 tools/configure_github.py --apply`로 Dependabot 알림과 브랜치 규칙을 활성화할 수 있습니다. 기존 규칙 세트는 덮어쓰지 않습니다. `--apply` 없이 실행하면 상태만 확인합니다. 이 명령은 `sar1241/dotmint` 전용입니다. 일반 사용자는 실행할 필요가 없습니다.

### 공개 편집기 자동 배포

편집기 원본은 `docs/`에서 수정합니다. [GitHub Actions 설정](.github/workflows/pages.yml)에 따라 `main`으로 보내는 풀 리퀘스트는 검사만 실행합니다. 공개 저장소의 `main`에 변경이 반영되면 같은 검사를 통과한 파일을 GitHub Pages에 배포합니다. 검사에 실패하면 이전 사이트가 유지됩니다. GitHub가 제공하는 일회성 작업 토큰을 사용하며 별도의 개인 액세스 토큰을 등록할 필요가 없습니다.

- 공개판에는 서버 호출, 키 입력, 온라인 AI 생성 기능이 없습니다. `docs/`에서 로컬 전용 코드와 공개 전용 코드가 갈리는 부분은 `dotmint:local`, `dotmint:public`, `dotmint:end` 주석으로 구분합니다.
- `tools/build_public.py`가 편집기를 한 파일로 묶고 인라인 스크립트와 스타일의 해시를 계산합니다. `dist/public/`에는 `index.html`과 빈 `.nojekyll`만 들어갑니다.
- GitHub Actions는 체크섬을 검증한 Gitleaks로 Git 이력과 최종 배포 폴더에서 인증 정보를 찾습니다.
- `tools/check_public.py`는 Git 추적 파일의 개인정보·인증 정보 패턴과 이미지 메타데이터를 점검합니다. 공개 HTML에서는 압축된 모션, 외부 통신, 위험한 스크립트 사용, 콘텐츠 보안 정책과 파일 목록을 추가로 확인합니다.
- `tools/check_public_browser.py`는 네트워크를 차단한 Chromium에서 애니메이션, JSON 열기와 편집, 프롬프트 생성, GIF·PNG·ZIP 내보내기를 확인합니다.
- 빌드 작업은 읽기 권한만 사용합니다. 별도 배포 작업에서 최신 `main` 커밋인지 확인하고 검사한 결과물만 게시합니다. 배포 후에는 실제 사이트의 HTML과 검사한 파일의 SHA-256을 비교합니다.
- Pages 소스가 `gh-pages` 브랜치의 루트이면 배포 작업이 `index.html`과 빈 `.nojekyll`만 포함하는 Git 트리를 검증합니다. 검증한 커밋에 성공 상태를 기록하고 브랜치를 갱신합니다. 이 브랜치는 게시용이므로 직접 편집하지 마세요. Pages 소스가 **GitHub Actions**이면 `github-pages` 환경에서 `main`의 배포를 허용해야 하며, 검사한 파일을 바로 게시합니다.

**공개 전에 확인할 사항** — GitHub에 푸시하면 Pages 검사가 끝나기 전에도 공개 저장소의 코드와 커밋 작성자 정보가 보입니다. 개인 이메일을 숨기려면 GitHub 이메일 설정의 비공개 주소를 Git 작성자 정보에 사용하세요. API 키나 개인 파일은 저장소에 넣지 마세요. 자동 검사는 알려진 패턴을 찾으므로 변경 내용도 직접 검토하세요.

로컬 검사는 Pillow, Playwright와 Chromium을 설치한 뒤 프로젝트 루트에서 실행합니다. 브라우저 실행 파일을 지정하려면 `CHROMIUM_PATH` 환경변수를 사용하세요.

```sh
python3 tools/build_public.py
python3 tools/check_public.py
python3 -m unittest discover -s tests -v
python3 tools/check_public_browser.py dist/public/index.html
```
