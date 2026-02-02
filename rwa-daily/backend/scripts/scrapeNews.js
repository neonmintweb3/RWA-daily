#!/usr/bin/env node

/**
 * RWA Daily 뉴스 수집 스크립트
 * 독립적으로 실행 가능한 CLI 도구
 * 
 * 사용법:
 *   node scripts/scrapeNews.js
 *   npm run scrape
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const { scrapeAllNews } = require('../scraper');
const { processAndSaveNews, loadNewsData } = require('../services/newsService');
const logger = require('../services/logger');

async function main() {
    const startTime = Date.now();
    const today = new Date().toISOString().split('T')[0];
    
    logger.info('═'.repeat(50));
    logger.info('🚀 RWA Daily News Collection Started');
    logger.info(`📅 Date: ${today} (UTC)`);
    logger.info('═'.repeat(50));
    
    try {
        // 기존 데이터 확인
        const existingData = await loadNewsData();
        if (existingData[today] && !process.argv.includes('--force')) {
            logger.info(`ℹ️  News for ${today} already exists. Use --force to overwrite.`);
            process.exit(0);
        }
        
        // 뉴스 수집
        logger.info('\n📰 Step 1: Collecting news from all sources...');
        const rawNews = await scrapeAllNews();
        
        if (rawNews.global.length === 0 && rawNews.korea.length === 0) {
            logger.warn('⚠️  No news collected from any source');
            process.exit(1);
        }
        
        // 뉴스 처리 및 저장
        logger.info('\n📝 Step 2: Processing and saving news...');
        const result = await processAndSaveNews(rawNews);
        
        // 결과 출력
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        
        logger.info('\n' + '═'.repeat(50));
        logger.info('✅ News Collection Completed Successfully');
        logger.info('═'.repeat(50));
        logger.info(`📊 Statistics:`);
        logger.info(`   - Global news: ${rawNews.global.length} articles`);
        logger.info(`   - Korea news: ${rawNews.korea.length} articles`);
        logger.info(`   - AI processed: ${result.processed ? 'Yes' : 'No'}`);
        logger.info(`   - Duration: ${duration}s`);
        logger.info('═'.repeat(50));
        
        process.exit(0);
        
    } catch (error) {
        logger.error('\n❌ News collection failed:', error);
        process.exit(1);
    }
}

// 실행
main();
