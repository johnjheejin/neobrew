# ☕ NEO BREW

> 원두량만 입력하면 나머지는 알아서 — 카츠야 테츠(Tetsu Kasuya)의 신(新) 다투(多投) 레시피를 위한 드립 타이머.

원두량(g)을 입력하면 각 푸어마다 저울이 몇 g이 될 때까지 부어야 하는지 알려주고,
정확한 타이밍마다 소리로 알려주는 인터랙티브 드립 가이드 웹앱입니다.

**Live:** https://neobrew.tmcowork.com

## 출처 (Source)

이 레시피는 **카츠야 테츠(Tetsu Kasuya)**의 유튜브 영상을 참고해 구현했습니다.

- 📺 **THE NEO BREW** — https://youtu.be/k0nsShguOsU

기존 4:6 메소드의 후속으로 공개된 새로운 푸어오버 레시피(다투/多投, 여러 번 나눠 붓기)를
직접 따라 하기 쉽도록 계산기 + 타이머 형태로 옮긴 것입니다. 레시피의 저작권/공은
원 저작자인 카츠야 테츠에게 있습니다.

## 레시피 요약

| 항목 | 값 |
| --- | --- |
| 비율 | 1 : 15 (원두 : 물) |
| 온도 | 95–96 ℃ |
| 분쇄도 | 초극조분쇄 (Comandante C40 기준 40~45 클릭) |
| 드리퍼 | HARIO NEO 추천 (V60도 가능) |
| 푸어 | 총 물량을 **10회 균등 분할** (부드럽게는 8회) |
| 간격 | 첫 푸어 후 **30초**, 이후 매 **15초** 간격 |
| 총 추출 시간 | 약 3분 30초 |

## 기능

- **원두량 → 자동 계산**: 원두량 입력 시 1:15 비율로 총 물량과 각 푸어의 누적 목표량을 실시간 계산 (10/15/20/25/30g 프리셋)
- **저울 눈금 중심 UI**: "저울이 150g 될 때까지 부어주세요" 방식으로 누적 총량을 초대형으로 표시
- **Drift-free 타이머**: `performance.now()` 기반 절대시간 계산 + requestAnimationFrame 이중 체크로 `setInterval` 드리프트 제거, 백그라운드 탭에서도 정확
- **사운드 알림**: Web Audio API로 각 푸어 3·2·1초 전 카운트다운 비프 + 푸어 순간 상승형 차임 + 완료 팡파레 (외부 오디오 파일 없이 브라우저에서 즉시 생성), 모바일 진동 지원
- **하단 고정 컨트롤**: 스크롤과 무관하게 항상 보이는 START/STOP 스티키 바 (iOS Safe Area 대응)
- **반응형**: 모바일 & 데스크톱 모두 지원

## 스택

- 순수 정적 웹앱 — HTML + CSS + vanilla JS (빌드 스텝 없음)
- **Cloudflare Pages** 호스팅
- 외부 의존성 없음 (오디오는 Web Audio API로 런타임 생성)

## 로컬 실행

정적 파일이라 아무 정적 서버로도 열립니다:

```bash
# 방법 1: 그냥 파일 열기
open public/index.html   # macOS
start public\index.html  # Windows

# 방법 2: wrangler로 로컬 프리뷰 (Pages 환경과 동일)
npm install
npm run dev              # http://localhost:8790
```

## 배포

```bash
npm run deploy
# = wrangler pages deploy public --project-name neobrew
```

커스텀 도메인 `neobrew.tmcowork.com`은 Cloudflare Pages 프로젝트 설정에서 연결.

## 사용법

1. 원두량(g) 입력 (기본 25g)
2. **START** 버튼 클릭
3. 저울을 보며 화면에 표시된 누적 목표량까지 물을 붓기
4. 각 푸어 타이밍마다 소리가 울리면 다음 푸어 시작
5. 총 10회 푸어 완료 → 드로우다운 후 완성 (약 3:30)

> 팁: 다음 푸어 타이밍이 되면 이전 물이 완전히 안 빠졌더라도 그대로 부어주세요 (영상에서 카츠야가 강조하는 부분).

---

레시피 © [Tetsu Kasuya](https://youtu.be/k0nsShguOsU) · 웹앱 구현은 개인 참고/학습용.
