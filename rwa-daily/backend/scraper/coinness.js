/**
 * Coinness 한국 뉴스 스크래퍼
 * 국내 RWA/STO/토큰화 뉴스 수집
 */

const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../services/logger');

const COINNESS_URL = process.env.COINNESS_URL || 'https://coinness.com/news';
const TIMEOUT = parseInt(process.env.SCRAPE_TIMEOUT) || 30000;
const MAX_ARTICLES = parseInt(process.env.MAX_ARTICLES_PER_SOURCE) || 20;

// RWA/STO 관련 키워드
const RWA_KEYWORDS = [
    'rwa', 'sto', '토큰증권', '토큰화', '실물자산',
    '조각투자', '스테이블코인', '디지털자산', '블록체인',
    '증권토큰', '자산토큰화', 'tokenization', 'tokenized',
    '신한', '예금토큰', '금융위', 'defi', '분산원장'
];

/**
 * Coinness에서 한국 뉴스 수집
 * @returns {Promise<Array>} 뉴스 배열
 */
async function scrapeCoinness() {
    logger.info('📰 Scraping Coinness Korea news...');
    
    try {
        const response = await axios.get(COINNESS_URL, {
            timeout: TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
            }
        });
        
        const $ = cheerio.load(response.data);
        const news = [];
        
        // Coinness 뉴스 카드 셀렉터
        $('article, .news-item, .news-card, .list-item, [class*="news"]').each((index, element) => {
            if (index >= MAX_ARTICLES * 2) return false; // 더 많이 수집 후 필터링
            
            const $el = $(element);
            
            const title = $el.find('h2, h3, h4, .title, .headline, a').first().text().trim();
            
            let link = $el.find('a').first().attr('href');
            if (link && !link.startsWith('http')) {
                link = new URL(link, 'https://coinness.com').href;
            }
            
            const summary = $el.find('p, .summary, .description').first().text().trim();
            const dateText = $el.find('time, .date, .timestamp, span[class*="time"]').first().text().trim();
            
            if (title && link && isRwaRelated(title + ' ' + summary)) {
                news.push({
                    title,
                    link,
                    summary: summary || '',
                    date: parseDateKorean(dateText),
                    source: 'Coinness',
                    tags: extractTags(title + ' ' + summary),
                    region: 'korea',
                    scrapedAt: new Date().toISOString()
                });
            }
        });
        
        // 중복 제거
        const uniqueNews = news.filter((item, index, self) =>
            index === self.findIndex(t => t.link === item.link)
        );
        
        logger.info(`✅ Scraped ${uniqueNews.length} RWA-related articles from Coinness`);
        return uniqueNews.slice(0, MAX_ARTICLES);
        
    } catch (error) {
        logger.error('❌ Failed to scrape Coinness:', error.message);
        return [];
    }
}

/**
 * 추가 한국 뉴스 소스 스크래핑 (블록미디어, 이데일리 등)
 */
async function scrapeAdditionalKoreanSources() {
    const sources = [
        {
            name: 'BlockMedia',
            url: 'https://www.blockmedia.co.kr/archives/category/news',
            baseUrl: 'https://www.blockmedia.co.kr'
        },
        {
            name: 'EzyEconomy',
            url: 'https://www.ezyeconomy.com/news/articleList.html?sc_section_code=S1N4',
            baseUrl: 'https://www.ezyeconomy.com'
        }
    ];
    
    const allNews = [];
    
    for (const source of sources) {
        try {
            const response = await axios.get(source.url, {
                timeout: TIMEOUT,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept-Language': 'ko-KR,ko;q=0.9'
                }
            });
            
            const $ = cheerio.load(response.data);
            
            $('article, .news-item, .list-block, li[class*="article"]').each((index, element) => {
                if (index >= 10) return false;
                
                const $el = $(element);
                const title = $el.find('h2, h3, h4, .title, a').first().text().trim();
                let link = $el.find('a').first().attr('href');
                
                if (link && !link.startsWith('http')) {
                    link = new URL(link, source.baseUrl).href;
                }
                
                if (title && link && isRwaRelated(title)) {
                    allNews.push({
                        title,
                        link,
                        summary: '',
                        date: new Date().toISOString(),
                        source: source.name,
                        tags: extractTags(title),
                        region: 'korea',
                        scrapedAt: new Date().toISOString()
                    });
                }
            });
            
            logger.info(`✅ Scraped from ${source.name}`);
        } catch (error) {
            logger.warn(`⚠️ Failed to scrape ${source.name}:`, error.message);
        }
    }
    
    return allNews;
}

/**
 * RWA 관련 뉴스인지 확인
 */
function isRwaRelated(text) {
    const lowerText = text.toLowerCase();
    return RWA_KEYWORDS.some(keyword => lowerText.includes(keyword.toLowerCase()));
}

/**
 * 태그 추출
 */
function extractTags(text) {
    const tags = [];
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('sto') || lowerText.includes('토큰증권')) tags.push('STO');
    if (lowerText.includes('rwa') || lowerText.includes('실물자산')) tags.push('RWA');
    if (lowerText.includes('스테이블') || lowerText.includes('stablecoin')) tags.push('스테이블코인');
    if (lowerText.includes('금융위') || lowerText.includes('규제')) tags.push('규제');
    if (lowerText.includes('신한') || lowerText.includes('국민') || lowerText.includes('하나')) tags.push('금융기관');
    
    return tags;
}

/**
 * 한국어 날짜 파싱
 */
function parseDateKorean(dateText) {
    if (!dateText) return new Date().toISOString();
    
    try {
        // "몇 시간 전", "몇 분 전" 등
        const hourMatch = dateText.match(/(\d+)\s*시간\s*전/);
        if (hourMatch) {
            const now = new Date();
            now.setHours(now.getHours() - parseInt(hourMatch[1]));
            return now.toISOString();
        }
        
        const minMatch = dateText.match(/(\d+)\s*분\s*전/);
        if (minMatch) {
            const now = new Date();
            now.setMinutes(now.getMinutes() - parseInt(minMatch[1]));
            return now.toISOString();
        }
        
        const dayMatch = dateText.match(/(\d+)\s*일\s*전/);
        if (dayMatch) {
            const now = new Date();
            now.setDate(now.getDate() - parseInt(dayMatch[1]));
            return now.toISOString();
        }
        
        // YYYY.MM.DD 또는 YYYY-MM-DD 형식
        const dateMatch = dateText.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
        if (dateMatch) {
            return new Date(dateMatch[1], dateMatch[2] - 1, dateMatch[3]).toISOString();
        }
        
        // MM.DD 형식 (현재 연도 가정)
        const shortMatch = dateText.match(/(\d{1,2})[.\-/](\d{1,2})/);
        if (shortMatch) {
            const now = new Date();
            return new Date(now.getFullYear(), shortMatch[1] - 1, shortMatch[2]).toISOString();
        }
        
        return new Date().toISOString();
    } catch {
        return new Date().toISOString();
    }
}

module.exports = { scrapeCoinness, scrapeAdditionalKoreanSources };
