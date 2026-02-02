/**
 * 뉴스 서비스
 * 뉴스 처리, AI 요약, 저장 관리
 */

const fs = require('fs').promises;
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');
const logger = require('./logger');
const { format, startOfDay, parseISO } = require('date-fns');
const { formatInTimeZone } = require('date-fns-tz');

const DATA_PATH = process.env.DATA_PATH || './data';
const NEWS_FILE = path.join(DATA_PATH, 'news.json');

// Claude API 클라이언트
let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
    anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY
    });
}

/**
 * 뉴스 처리 및 저장
 * @param {Object} rawNews - 스크래핑된 원본 뉴스
 */
async function processAndSaveNews(rawNews) {
    logger.info('📝 Processing and saving news...');
    
    // 오늘 날짜 (UTC 기준)
    const today = formatInTimeZone(new Date(), 'UTC', 'yyyy-MM-dd');
    
    // 기존 데이터 로드
    let existingData = await loadNewsData();
    
    // 오늘 뉴스 처리
    const todayNews = {
        date: today,
        updatedAt: new Date().toISOString(),
        global: rawNews.global,
        korea: rawNews.korea,
        summary: null,
        processed: false
    };
    
    // AI로 뉴스 요약 생성
    if (anthropic && (rawNews.global.length > 0 || rawNews.korea.length > 0)) {
        try {
            todayNews.summary = await generateNewsSummary(rawNews);
            todayNews.processed = true;
            logger.info('✅ AI summary generated successfully');
        } catch (error) {
            logger.error('❌ Failed to generate AI summary:', error.message);
        }
    }
    
    // 기존 데이터에 오늘 뉴스 추가/업데이트
    existingData[today] = todayNews;
    
    // 데이터 저장
    await saveNewsData(existingData);
    
    logger.info(`✅ News saved for ${today}`);
    return todayNews;
}

/**
 * Claude API를 사용한 뉴스 요약 생성
 */
async function generateNewsSummary(rawNews) {
    if (!anthropic) {
        throw new Error('Anthropic API not configured');
    }
    
    const newsText = formatNewsForSummary(rawNews);
    
    const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages: [
            {
                role: 'user',
                content: `다음은 오늘의 RWA(실물자산 토큰화) 관련 뉴스입니다. 아래 형식에 맞춰 한국어로 요약해 주세요.

뉴스 데이터:
${newsText}

다음 JSON 형식으로 응답해 주세요:
{
    "greeting": "오늘의 인사말 (이모지 포함, 예: 안녕하세요! 👋)",
    "greetingSub": "오늘 뉴스의 핵심 메시지 요약 (1-2문장)",
    "summaryPoints": [
        "요약 포인트 1 (핵심 키워드를 <strong>태그</strong>로 강조)",
        "요약 포인트 2",
        "요약 포인트 3",
        "요약 포인트 4",
        "요약 포인트 5"
    ],
    "sections": [
        {
            "number": 1,
            "title": "섹션 제목 (예: 주요 시장 뉴스)",
            "news": [
                {
                    "title": "뉴스 제목 (한국어 번역)",
                    "link": "원본 링크",
                    "detail": "2-3문장 상세 설명",
                    "tag": "태그명 (글로벌/국내/규제/기술 중 하나)",
                    "tagClass": "tag-global/tag-korea/tag-regulation/tag-tech 중 하나"
                }
            ]
        }
    ],
    "otherNews": [
        {
            "title": "기타 뉴스 제목",
            "link": "링크",
            "summary": "한줄 요약"
        }
    ]
}

주의사항:
1. 영어 뉴스 제목은 자연스러운 한국어로 번역
2. 가장 중요한 뉴스 5개를 summaryPoints에 포함
3. 섹션은 4개로 구성: 시장 동향, 규제/제도, 기술/플랫폼, 국내 뉴스
4. 각 섹션에 2-4개의 뉴스 포함
5. 나머지는 otherNews에 간략히 정리
6. 반드시 유효한 JSON만 응답 (다른 텍스트 없이)`
            }
        ]
    });
    
    // JSON 파싱
    const responseText = message.content[0].text;
    
    try {
        // JSON 블록 추출
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
        throw new Error('No valid JSON found in response');
    } catch (error) {
        logger.error('Failed to parse AI response:', error.message);
        logger.debug('Raw response:', responseText);
        throw error;
    }
}

/**
 * 뉴스를 요약용 텍스트로 포맷팅
 */
function formatNewsForSummary(rawNews) {
    let text = '=== 글로벌 뉴스 ===\n';
    
    rawNews.global.slice(0, 15).forEach((news, i) => {
        text += `${i + 1}. ${news.title}\n`;
        text += `   링크: ${news.link}\n`;
        if (news.summary) text += `   요약: ${news.summary}\n`;
        text += `   출처: ${news.source}\n\n`;
    });
    
    text += '\n=== 한국 뉴스 ===\n';
    
    rawNews.korea.slice(0, 10).forEach((news, i) => {
        text += `${i + 1}. ${news.title}\n`;
        text += `   링크: ${news.link}\n`;
        if (news.summary) text += `   요약: ${news.summary}\n`;
        text += `   출처: ${news.source}\n\n`;
    });
    
    return text;
}

/**
 * 뉴스 데이터 로드
 */
async function loadNewsData() {
    try {
        await fs.mkdir(DATA_PATH, { recursive: true });
        const data = await fs.readFile(NEWS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return {};
        }
        throw error;
    }
}

/**
 * 뉴스 데이터 저장
 */
async function saveNewsData(data) {
    await fs.mkdir(DATA_PATH, { recursive: true });
    await fs.writeFile(NEWS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * 특정 날짜의 뉴스 조회
 */
async function getNewsForDate(dateStr) {
    const data = await loadNewsData();
    return data[dateStr] || null;
}

/**
 * 뉴스가 있는 날짜 목록 조회
 */
async function getAvailableDates() {
    const data = await loadNewsData();
    return Object.keys(data).sort().reverse();
}

/**
 * 최근 N일간의 뉴스 조회
 */
async function getRecentNews(days = 7) {
    const data = await loadNewsData();
    const dates = Object.keys(data).sort().reverse().slice(0, days);
    
    return dates.reduce((result, date) => {
        result[date] = data[date];
        return result;
    }, {});
}

module.exports = {
    processAndSaveNews,
    getNewsForDate,
    getAvailableDates,
    getRecentNews,
    loadNewsData,
    saveNewsData
};
