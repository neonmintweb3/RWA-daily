/**
 * RWA.xyz 뉴스 스크래퍼
 * 글로벌 RWA/토큰화 뉴스 수집
 */

const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../services/logger');

const RWAXYZ_URL = process.env.RWAXYZ_NEWS_URL || 'https://app.rwa.xyz/news';
const TIMEOUT = parseInt(process.env.SCRAPE_TIMEOUT) || 30000;
const MAX_ARTICLES = parseInt(process.env.MAX_ARTICLES_PER_SOURCE) || 20;

/**
 * RWA.xyz에서 뉴스 수집
 * @returns {Promise<Array>} 뉴스 배열
 */
async function scrapeRwaXyz() {
    logger.info('📰 Scraping RWA.xyz news...');
    
    try {
        const response = await axios.get(RWAXYZ_URL, {
            timeout: TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5'
            }
        });
        
        const $ = cheerio.load(response.data);
        const news = [];
        
        // RWA.xyz의 뉴스 카드 셀렉터 (실제 사이트 구조에 맞게 조정 필요)
        $('article, .news-item, .news-card, [data-news-item]').each((index, element) => {
            if (index >= MAX_ARTICLES) return false;
            
            const $el = $(element);
            
            // 제목 추출
            const title = $el.find('h2, h3, .title, .headline').first().text().trim();
            
            // 링크 추출
            let link = $el.find('a').first().attr('href');
            if (link && !link.startsWith('http')) {
                link = new URL(link, 'https://app.rwa.xyz').href;
            }
            
            // 요약 추출
            const summary = $el.find('p, .summary, .description, .excerpt').first().text().trim();
            
            // 날짜 추출
            const dateText = $el.find('time, .date, .timestamp').first().text().trim() || 
                            $el.find('time, .date, .timestamp').first().attr('datetime');
            
            // 소스 추출
            const source = $el.find('.source, .publisher').first().text().trim() || 'RWA.xyz';
            
            // 카테고리/태그 추출
            const tags = [];
            $el.find('.tag, .category, .label').each((i, tag) => {
                tags.push($(tag).text().trim());
            });
            
            if (title && link) {
                news.push({
                    title,
                    link,
                    summary: summary || '',
                    date: parseDate(dateText),
                    source,
                    tags,
                    region: 'global',
                    scrapedAt: new Date().toISOString()
                });
            }
        });
        
        logger.info(`✅ Scraped ${news.length} articles from RWA.xyz`);
        return news;
        
    } catch (error) {
        logger.error('❌ Failed to scrape RWA.xyz:', error.message);
        return [];
    }
}

/**
 * 날짜 문자열 파싱
 */
function parseDate(dateText) {
    if (!dateText) return new Date().toISOString();
    
    try {
        // "2 hours ago", "3 days ago" 등 상대 시간 처리
        const relativeMatch = dateText.match(/(\d+)\s*(hour|day|minute|week|month)s?\s*ago/i);
        if (relativeMatch) {
            const value = parseInt(relativeMatch[1]);
            const unit = relativeMatch[2].toLowerCase();
            const now = new Date();
            
            switch (unit) {
                case 'minute':
                    now.setMinutes(now.getMinutes() - value);
                    break;
                case 'hour':
                    now.setHours(now.getHours() - value);
                    break;
                case 'day':
                    now.setDate(now.getDate() - value);
                    break;
                case 'week':
                    now.setDate(now.getDate() - (value * 7));
                    break;
                case 'month':
                    now.setMonth(now.getMonth() - value);
                    break;
            }
            return now.toISOString();
        }
        
        // ISO 형식 또는 일반 날짜
        const parsed = new Date(dateText);
        if (!isNaN(parsed.getTime())) {
            return parsed.toISOString();
        }
        
        return new Date().toISOString();
    } catch {
        return new Date().toISOString();
    }
}

module.exports = { scrapeRwaXyz };
