/**
 * 뉴스 스크래퍼 통합 모듈
 * 모든 소스에서 뉴스를 수집하고 통합
 */

const { scrapeRwaXyz } = require('./rwaxyz');
const { scrapeCoinness, scrapeAdditionalKoreanSources } = require('./coinness');
const logger = require('../services/logger');

/**
 * 모든 소스에서 뉴스 수집
 * @returns {Promise<Object>} 수집된 뉴스
 */
async function scrapeAllNews() {
    logger.info('🚀 Starting news scraping from all sources...');
    
    const startTime = Date.now();
    const results = {
        global: [],
        korea: [],
        errors: [],
        metadata: {
            scrapedAt: new Date().toISOString(),
            duration: 0
        }
    };
    
    // 병렬로 모든 소스 스크래핑
    const scrapePromises = [
        // 글로벌 뉴스
        scrapeRwaXyz()
            .then(news => { results.global.push(...news); })
            .catch(err => { results.errors.push({ source: 'RWA.xyz', error: err.message }); }),
        
        // 한국 뉴스
        scrapeCoinness()
            .then(news => { results.korea.push(...news); })
            .catch(err => { results.errors.push({ source: 'Coinness', error: err.message }); }),
        
        // 추가 한국 소스
        scrapeAdditionalKoreanSources()
            .then(news => { results.korea.push(...news); })
            .catch(err => { results.errors.push({ source: 'Additional Korean', error: err.message }); })
    ];
    
    await Promise.all(scrapePromises);
    
    // 중복 제거
    results.global = deduplicateNews(results.global);
    results.korea = deduplicateNews(results.korea);
    
    // 날짜순 정렬 (최신순)
    results.global.sort((a, b) => new Date(b.date) - new Date(a.date));
    results.korea.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    results.metadata.duration = Date.now() - startTime;
    
    logger.info(`✅ Scraping completed in ${results.metadata.duration}ms`);
    logger.info(`   Global: ${results.global.length} articles`);
    logger.info(`   Korea: ${results.korea.length} articles`);
    if (results.errors.length > 0) {
        logger.warn(`   Errors: ${results.errors.length}`);
    }
    
    return results;
}

/**
 * 뉴스 중복 제거
 */
function deduplicateNews(news) {
    const seen = new Set();
    return news.filter(item => {
        // URL 또는 제목 기준 중복 제거
        const key = item.link || item.title;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}

module.exports = { scrapeAllNews };
