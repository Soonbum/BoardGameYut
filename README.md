# 윷놀이 (BoardGameYut)

three.js와 React로 만든 3D 윷놀이입니다. 한 기기에서 2\~20명이 돌아가며 둡니다.

**온라인으로 바로 플레이: <https://soonbum.github.io/BoardGameYut/>** (PC, 휴대전화 모두 가능)

## 안드로이드 앱(APK)으로 설치하기

1. 휴대전화에서 [BoardGameYut.apk](https://github.com/Soonbum/BoardGameYut/releases/latest/download/BoardGameYut.apk)를 받습니다. 항상 최신 버전입니다.
2. 받은 파일을 엽니다. 처음에는 "출처를 알 수 없는 앱" 설치를 허용해야 합니다.

안드로이드 8.0 이상에서 되고, 설치한 뒤에는 인터넷 없이도 할 수 있습니다. 새 버전은 같은 방법으로 받아 덮어 설치하면 되며, 설정과 진행 중인 게임은 그대로 남습니다. 브라우저에서 하던 게임은 앱으로 이어지지 않습니다.

## PC에 설치해서 실행하기

직접 빌드해 내 컴퓨터에서 실행하는 방법입니다. 한 번 설치하면 인터넷 없이도 플레이할 수 있습니다.

1. 다음 두 프로그램을 설치합니다.
   - [Node.js](https://nodejs.org) LTS 버전 (22.12 이상)
   - [Git](https://git-scm.com). 없으면 이 저장소의 **Code → Download ZIP**으로 받아 압축을 풀어도 됩니다.
2. 터미널에서 게임을 받아 빌드합니다. Windows에서는 **명령 프롬프트**(cmd)를 쓰세요. PowerShell에서는 보안 설정 때문에 `npm`이 막힐 수 있습니다.

   ```bash
   git clone https://github.com/Soonbum/BoardGameYut.git
   cd BoardGameYut
   npm install
   npm run build
   ```

   ZIP으로 받았다면 `git clone` 대신 압축을 푼 폴더로 이동한 뒤 `npm install`부터 실행합니다.
3. 게임을 실행합니다.

   ```bash
   npm run preview
   ```

   브라우저에서 <http://localhost:4173>을 엽니다. 끝낼 때는 터미널에서 `Ctrl+C`를 누릅니다.

다음부터는 `BoardGameYut` 폴더에서 3번만 하면 됩니다. 새 버전을 받으려면 `git pull`을 한 뒤 `npm install`과 `npm run build`를 다시 실행합니다.

> `dist/index.html`을 더블클릭해서 열면 브라우저 보안 정책 때문에 게임이 뜨지 않습니다. 꼭 `npm run preview`로 실행하세요.
> 저장된 게임과 설정은 주소별로 따로 보관되므로, 온라인에서 하던 게임이 PC 설치본으로 이어지지는 않습니다.

## 개발

```bash
npm run dev      # 개발 서버 (고친 내용이 바로 반영됨)
npm test         # 규칙·저장 테스트
npm run build    # dist/에 정적 파일 생성
```

## 배포

`main`에 올라간 코드는 테스트와 빌드를 통과하면 GitHub Actions가 <https://soonbum.github.io/BoardGameYut/>에 배포합니다.
처음 한 번은 저장소 Settings → Pages → Source를 **GitHub Actions**로 바꿔야 합니다.

## APK 자동 빌드

`main`에 코드가 올라가면 GitHub Actions(`apk.yml`)가 테스트하고 APK를 빌드해 [Releases](https://github.com/Soonbum/BoardGameYut/releases)에 올립니다. 버전은 `1.0.커밋수`로 저절로 올라갑니다.

- 서명 키는 저장소 Settings → Secrets and variables → Actions의 `ANDROID_KEYSTORE_BASE64`에 있습니다(키 저장소 파일을 base64로 바꾼 값). 키를 바꾸거나 잃어버리면 이미 설치한 앱에 덮어 설치할 수 없습니다.
- 직접 빌드하려면 Android SDK를 설치하고 `npm run build` 뒤에 `android/gradlew -p android :app:assembleRelease`를 실행합니다. 이렇게 만든 APK는 디버그 키로 서명되므로 Release의 앱 위에는 설치되지 않습니다.

## 기능

- 플레이어 2\~20명, 한 사람당 말 1\~20개, 백도 켜기/끄기
- 플레이어별 이름, 말 색, 말 모양(동전·장기알·졸·미니캐릭터·큐브펫). 미니캐릭터와 큐브펫은 한 플레이어의 말도 모두 모습이 다릅니다.
- 시점 회전·줌·이동 (마우스, 터치)
- 화면 상단에 플레이어별로 들어온 말 개수 표시
- 윷 던지는 소리와 말 움직이는 소리 (게임 화면에서 켜고 끄기)
- 설정과 진행 중인 게임을 local storage에 자동 저장
- 세로·가로 화면에 맞춰 말판과 윷판 배치 변경

## 적용한 규칙

지역마다 다른 부분은 다음과 같이 정했습니다.

- 윷·모가 나오면 한 번 더 던집니다. 상대 말을 잡아도 한 번 더 던지며, 윷·모로 잡으면 두 기회를 모두 얻습니다.
- 던질 기회를 다 쓴 뒤에 말을 고릅니다. 결과가 여럿이면 쓰는 순서는 자유입니다.
- 모서리와 방에 정확히 멈춘 말은 다음 이동 때 반드시 지름길로 갑니다.
- 출발점(참먹이)에 멈춘 말은 아직 난 것이 아니며, 한 칸 이상 더 가야 납니다.
- 백도는 온 길로 한 칸 물러납니다. 판 위에 말이 없으면 차례가 넘어갑니다.
- 가락은 60% 확률로 평평한 면이 위로 옵니다(`FLAT_UP_CHANCE`). 그래서 모가 윷보다 드뭅니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `src/game/board.ts` | 윷판 29밭의 좌표와 길 |
| `src/game/engine.ts` | 게임 규칙 (화면과 무관한 순수 함수) |
| `src/game/storage.ts` | local storage 저장과 검증 |
| `src/game/sound.ts` | 효과음 (음원 파일 없이 Web Audio로 생성) |
| `src/game/useGame.ts` | 규칙과 애니메이션 연결 |
| `src/three/` | 3D 화면 |
| `src/three/pieceDesigns.tsx` | 말 디자인 목록 |
| `src/ui/` | 설정, 점수판, 조작 화면 |

## 말 디자인 추가하기

`src/three/pieceDesigns.tsx`의 `PIECE_DESIGNS`에 항목을 추가하면 설정 화면에 바로 나타납니다.
`Model`은 플레이어 색과 번호를 받는 React 컴포넌트이고, 반지름 `PIECE_RADIUS`(0.44) 안에서 바닥이 `y=0`에 오도록 그립니다.
`individual`을 켜면 말을 쌓지 않고 나란히 세우며, `variant` 값으로 말마다 다른 모습을 그릴 수 있습니다.
외부 3D 모델을 쓰는 예는 `src/three/figureModel.tsx`에 있습니다. 아직 게임 안에서 모델 파일을 올리는 화면은 없습니다.

미니캐릭터(20종)와 큐브펫(45종)은 [Kenney](https://www.kenney.nl)의 Mini Characters 2.0과 Cube Pets 3.0(모두 CC0)입니다. `src/assets/`의 GLB는 원본에서 애니메이션을 빼고 묶음마다 한 파일로 줄인 것으로, 다음 명령으로 다시 만들 수 있습니다.

```bash
node scripts/bake-figures.mjs "<Mini Characters>/Models/GLB format" character src/assets/mini-characters.glb
node scripts/bake-figures.mjs "<Cube Pets>/Models/GLB format" animal src/assets/cube-pets.glb
```
