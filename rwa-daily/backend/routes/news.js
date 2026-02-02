/**
 * 뉴스 API 라우트
 * REST API 엔드포인트 정의
 */

const express = require('express');
const router = express.Router();
const { 
    getNewsForDate, 
    getAvailableDates, 
    getRecentNews,
    loadNewsData 
} = require('../services/newsService');
const logger = require('../services/logger');

/**
 * GET /api/news
 * 모든 뉴스 데이터 조회 (캘린더용)
 */
router.get('/', async (req, res) => {
    try {
        const data = await loadNewsData();
        
        // 캘린더 표시용으로 날짜별 존재 여부만 반환
        const calendar = {};
        for (const [date, news] of Object.entries(data)) {
            calendar[date] = {
                exists: true,
                hasGlobal: news.global?.length > 0,
                hasKorea: news.korea?.length > 0,
                processed: news.processed || false
            };
        }
        
        res.json({
            success: true,
            calendar,
            totalDays: Object.keys(calendar).length
        });
    } catch (error) {
        logger.error('Failed to get news calendar:', error);
        res.status(500).json({ error: 'Failed to load news data' });
    }
});

/**
 * GET /api/news/dates
 * 뉴스가 있는 날짜 목록 조회
 */
router.get('/dates', async (req, res) => {
    try {
        const dates = await getAvailableDates();
        res.json({
            success: true,
            dates,
            count: dates.length
        });
    } catch (error) {
        logger.error('Failed to get available dates:', error);
        res.status(500).json({ error: 'Failed to load dates' });
    }
});

/**
 * GET /api/news/recent
 * 최근 N일간 뉴스 조회
 */
router.get('/recent', async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 7;
        const news = await getRecentNews(Math.min(days, 30)); // 최대 30일
        
        res.json({
            success: true,
            news,
            count: Object.keys(news).length
        });
    } catch (error) {
        logger.error('Failed to get recent news:', error);
        res.status(500).json({ error: 'Failed to load recent news' });
    }
});

/**
 * GET /api/news/today
 * 오늘 뉴스 조회
 */
router.get('/today', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const news = await getNewsForDate(today);
        
        if (!news) {
            return res.json({
                success: true,
                exists: false,
                date: today,
                message: 'No news available for today yet'
            });
        }
        
        res.json({
            success: true,
            exists: true,
            date: today,
            data: formatNewsForFrontend(news)
        });
    } catch (error) {
        logger.error('Failed to get today news:', error);
        res.status(500).json({ error: 'Failed to load today news' });
    }
});

/**
 * GET /api/news/:date
 * 특정 날짜 뉴스 조회
 */
router.get('/:date', async (req, res) => {
    try {
        const { date } = req.params;
        
        // 날짜 형식 검증 (YYYY-MM-DD)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ 
                error: 'Invalid date format. Use YYYY-MM-DD' 
            });
        }
        
        const news = await getNewsForDate(date);
        
        if (!news) {
            return res.json({
                success: true,
                exists: false,
                date,
                message: 'No news available for this date'
            });
        }
        
        res.json({
            success: true,
            exists: true,
            date,
            data: formatNewsForFrontend(news)
        });
    } catch (error) {
        logger.error(`Failed to get news for ${req.params.date}:`, error);
        res.status(500).json({ error: 'Failed to load news' });
    }
});

/**
 * 뉴스 데이터를 프론트엔드 형식으로 변환
 */
function formatNewsForFrontend(news) {
    // AI 요약이 있으면 그대로 사용
    if (news.summary && news.processed) {
        return {
            exists: true,
            data: news.summary
        };
    }
    
    // AI 요약이 없으면 기본 형식으로 변환
    return {
        exists: true,
        data: {
            greeting: "안녕하세요! 👋",
            greetingSub: "오늘의 RWA/토큰화 시장 뉴스를 정리해 드립니다.",
            summaryPoints: generateBasicSummary(news),
            sections: generateBasicSections(news),
            otherNews: []
        }
    };
}

/**
 * 기본 요약 포인트 생성
 */
function generateBasicSummary(news) {
    const points = [];
    
    // 글로벌 뉴스에서 주요 포인트 추출
    news.global?.slice(0, 3).forEach(item => {
        points.push(`<strong>${item.source}</strong>: ${item.title}`);
    });
    
    // 한국 뉴스에서 주요 포인트 추출
    news.korea?.slice(0, 2).forEach(item => {
        points.push(`<strong>${item.source}</strong>: ${item.title}`);
    });
    
    return points.slice(0, 5);
}

/**
 * 기본 섹션 생성
 */
function generateBasicSections(news) {
    const sections = [];
    
    if (news.global?.length > 0) {
        sections.push({
            number: 1,
            title: "글로벌 RWA 뉴스",
            news: news.global.slice(0, 5).map(item => ({
                title: item.title,
                link: item.link,
                detail: item.summary || '자세한 내용은 링크를 참조하세요.',
                tag: "글로벌",
                tagClass: "tag-global"
            })),
            reference: {
                title: "Reference",
                links: [{ name: "RWA.xyz News", url: "https://app.rwa.xyz/news" }]
            }
        });
    }
    
    if (news.korea?.length > 0) {
        sections.push({
            number: 2,
            title: "국내 RWA/STO 뉴스",
            news: news.korea.slice(0, 5).map(item => ({
                title: item.title,
                link: item.link,
                detail: item.summary || '자세한 내용은 링크를 참조하세요.',
                tag: "국내",
                tagClass: "tag-korea"
            })),
            reference: {
                title: "Reference",
                links: [{ name: "Coinness", url: "https://coinness.com/news" }]
            }
        });
    }
    
    return sections;
}

module.exports = router;
