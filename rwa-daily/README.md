# RWA Daily - 실물자산 토큰화 뉴스 자동 수집 시스템

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20+-339933?style=flat-square&logo=node.js" alt="Node.js">
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker" alt="Docker">
  <img src="https://img.shields.io/badge/Claude_AI-Powered-FF6B6B?style=flat-square" alt="Claude AI">
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="License">
</p>

매일 UTC+0 00:00에 RWA(실물자산 토큰화) 관련 뉴스를 자동으로 수집하고, Claude AI로 요약하여 제공하는 시스템입니다.

## 🌟 주요 기능

- **자동 뉴스 수집**: 매일 UTC 00:00에 글로벌/한국 RWA 뉴스 자동 수집
- **AI 요약**: Claude API를 활용한 뉴스 요약 및 구조화
- **캘린더 UI**: 날짜별 뉴스 탐색이 가능한 인터랙티브 캘린더
- **REST API**: 뉴스 데이터 조회를 위한 API 제공
- **Docker 지원**: 컨테이너화된 배포 환경

## 📁 프로젝트 구조

```
rwa-daily/
├── backend/
│   ├── server.js           # Express 서버
│   ├── scraper/            # 뉴스 스크래퍼
│   │   ├── index.js        # 스크래퍼 통합
│   │   ├── rwaxyz.js       # RWA.xyz 스크래퍼
│   │   └── coinness.js     # Coinness 스크래퍼
│   ├── services/
│   │   ├── newsService.js  # 뉴스 처리 서비스
│   │   └── logger.js       # 로깅 서비스
│   ├── routes/
│   │   └── news.js         # API 라우트
│   ├── scripts/
│   │   └── scrapeNews.js   # CLI 스크립트
│   ├── data/               # 뉴스 데이터 저장
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   └── index.html          # 웹 프론트엔드
├── .github/
│   └── workflows/
│       └── daily-news.yml  # GitHub Actions
├── docker-compose.yml
└── README.md
```

## 🚀 빠른 시작

### 1. 저장소 클론

```bash
git clone https://github.com/your-username/rwa-daily.git
cd rwa-daily
```

### 2. 환경 변수 설정

```bash
cp backend/.env.example backend/.env
```

`.env` 파일을 편집하여 필요한 값을 설정:

```env
# 필수
ANTHROPIC_API_KEY=sk-ant-api03-your-api-key
ADMIN_KEY=your-secure-admin-key

# 선택
PORT=3000
LOG_LEVEL=info
```

### 3. 실행 방법

#### 방법 A: Docker (권장)

```bash
# 빌드 및 실행
docker-compose up -d

# 로그 확인
docker-compose logs -f
```

#### 방법 B: 로컬 개발

```bash
# 백엔드 의존성 설치
cd backend
npm install

# 개발 모드 실행
npm run dev

# 또는 프로덕션 모드
npm start
```

### 4. 접속

- **웹 UI**: http://localhost:3000
- **API**: http://localhost:3000/api/news

## 📡 API 엔드포인트

| 메서드 | 엔드포인트 | 설명 |
|--------|-----------|------|
| GET | `/api/health` | 서버 상태 확인 |
| GET | `/api/news` | 캘린더 데이터 (날짜별 뉴스 존재 여부) |
| GET | `/api/news/dates` | 뉴스가 있는 날짜 목록 |
| GET | `/api/news/today` | 오늘 뉴스 |
| GET | `/api/news/recent?days=7` | 최근 N일 뉴스 |
| GET | `/api/news/:date` | 특정 날짜 뉴스 (YYYY-MM-DD) |
| POST | `/api/admin/scrape` | 수동 뉴스 수집 (관리자) |

### API 응답 예시

```json
GET /api/news/2026-02-02

{
  "success": true,
  "exists": true,
  "date": "2026-02-02",
  "data": {
    "greeting": "안녕하세요! 👋",
    "greetingSub": "오늘의 RWA 뉴스입니다.",
    "summaryPoints": [...],
    "sections": [...],
    "otherNews": [...]
  }
}
```

## ⏰ 자동화 설정

### GitHub Actions (권장)

프로젝트를 GitHub에 푸시하면 자동으로 매일 UTC 00:00에 뉴스가 수집됩니다.

**필요한 Secrets 설정:**

1. Repository Settings > Secrets and variables > Actions
2. 다음 시크릿 추가:
   - `ANTHROPIC_API_KEY`: Claude API 키
   - `DEPLOY_HOST`: 배포 서버 주소 (선택)
   - `DEPLOY_USER`: SSH 사용자명 (선택)
   - `DEPLOY_KEY`: SSH 개인키 (선택)

### 서버 Cron (대안)

```bash
# crontab -e
# 매일 UTC 00:00에 실행
0 0 * * * cd /opt/rwa-daily/backend && /usr/bin/node scripts/scrapeNews.js >> /var/log/rwa-daily.log 2>&1
```

## 🔧 수동 뉴스 수집

### CLI 사용

```bash
cd backend

# 일반 실행 (기존 뉴스가 있으면 스킵)
npm run scrape

# 강제 업데이트
node scripts/scrapeNews.js --force
```

### API 사용

```bash
curl -X POST http://localhost:3000/api/admin/scrape \
  -H "X-Admin-Key: your-admin-key"
```

## 🛠 커스터마이징

### 뉴스 소스 추가

`backend/scraper/` 디렉토리에 새 스크래퍼 모듈 추가:

```javascript
// backend/scraper/newSource.js
async function scrapeNewSource() {
    // 스크래핑 로직
    return [{ title, link, summary, date, source }];
}

module.exports = { scrapeNewSource };
```

`backend/scraper/index.js`에 통합:

```javascript
const { scrapeNewSource } = require('./newSource');

// scrapeAllNews 함수에 추가
scrapeNewSource()
    .then(news => { results.global.push(...news); })
    .catch(err => { results.errors.push({ source: 'NewSource', error: err.message }); }),
```

### AI 프롬프트 수정

`backend/services/newsService.js`의 `generateNewsSummary` 함수에서 프롬프트 수정

## 📊 모니터링

### 로그 확인

```bash
# Docker
docker-compose logs -f rwa-daily

# 로컬
tail -f backend/data/logs/combined.log
```

### 헬스체크

```bash
curl http://localhost:3000/api/health
```

## 🐛 트러블슈팅

### 스크래핑 실패

1. 네트워크 연결 확인
2. 대상 사이트 구조 변경 확인
3. `LOG_LEVEL=debug`로 상세 로그 확인

### AI 요약 실패

1. `ANTHROPIC_API_KEY` 유효성 확인
2. API 할당량 확인
3. 원본 뉴스 없이 저장됨 (기본 형식)

### Docker 빌드 실패

```bash
# 캐시 없이 재빌드
docker-compose build --no-cache
docker-compose up -d
```

## 📝 라이선스

MIT License

## 🤝 기여

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

**RWA Daily** - 실물자산 토큰화 뉴스의 모든 것 🌐
