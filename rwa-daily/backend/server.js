/**
 * RWA Daily Backend Server
 * 매일 UTC+0 00:00에 RWA 뉴스를 자동 수집하고 제공하는 서버
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const fs = require('fs').promises;
const cron = require('node-cron');

const newsRoutes = require('./routes/news');
const { scrapeAllNews } = require('./scraper');
const { processAndSaveNews } = require('./services/newsService');
const logger = require('./services/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
    methods: ['GET', 'POST'],
    credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// API Routes
app.use('/api/news', newsRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        timezone: 'UTC'
    });
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ============================================
// 스케줄러: 매일 UTC 00:00에 뉴스 수집
// ============================================
cron.schedule('0 0 * * *', async () => {
    logger.info('🕛 Daily news scraping started (UTC 00:00)');
    
    try {
        const rawNews = await scrapeAllNews();
        await processAndSaveNews(rawNews);
        logger.info('✅ Daily news scraping completed successfully');
    } catch (error) {
        logger.error('❌ Daily news scraping failed:', error);
    }
}, {
    timezone: 'UTC'
});

// 수동 트리거 엔드포인트 (관리자용)
app.post('/api/admin/scrape', async (req, res) => {
    const adminKey = req.headers['x-admin-key'];
    
    if (adminKey !== process.env.ADMIN_KEY) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    try {
        logger.info('🔄 Manual scraping triggered');
        const rawNews = await scrapeAllNews();
        await processAndSaveNews(rawNews);
        res.json({ success: true, message: 'News scraped and saved successfully' });
    } catch (error) {
        logger.error('Manual scraping failed:', error);
        res.status(500).json({ error: 'Scraping failed', details: error.message });
    }
});

// Error handling
app.use((err, req, res, next) => {
    logger.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, () => {
    logger.info(`🚀 RWA Daily Server running on port ${PORT}`);
    logger.info(`📅 News will be updated daily at UTC 00:00`);
    logger.info(`🌐 Frontend: http://localhost:${PORT}`);
    logger.info(`📡 API: http://localhost:${PORT}/api/news`);
});

module.exports = app;
