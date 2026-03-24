const bdjobsService = require('../services/bdjobsService');
const logger = require('../utils/logger');

class BdjobsController {
  async getLinks(req, res) {
    try {
      const links = await bdjobsService.getLinksFromHomepage();
      res.json({ success: true, links, count: links.length });
    } catch (error) {
      logger.error('Error getting bdjobs links:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async crawlAndCategorize(req, res) {
    try {
      logger.info('Starting bdjobs categorization crawl...');
      const result = await bdjobsService.crawlAndCategorize();
      res.json(result);
    } catch (error) {
      logger.error('Bdjobs categorization error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async processPages(req, res) {
    try {
      logger.info('Processing not visited bdjobs pages...');
      const result = await bdjobsService.processNotVisitedPages();
      res.json(result);
    } catch (error) {
      logger.error('Bdjobs processing error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async crawlCategoryPages(req, res) {
    try {
      logger.info('Crawling category pages to find job detail URLs...');
      const result = await bdjobsService.crawlCategoryPages();
      res.json(result);
    } catch (error) {
      logger.error('Error crawling category pages:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async getStats(req, res) {
    try {
      const stats = await bdjobsService.getStats();
      res.json(stats);
    } catch (error) {
      logger.error('Error fetching bdjobs stats:', error);
      res.status(500).json({ error: error.message });
    }
  }

  async clearData(req, res) {
    try {
      const result = await bdjobsService.clearAllData();
      res.json(result);
    } catch (error) {
      logger.error('Error clearing bdjobs data:', error);
      res.status(500).json({ error: error.message });
    }
  }

  async resetCategoryPages(req, res) {
    try {
      const result = await bdjobsService.resetCategoryPagesToNotVisited();
      res.json(result);
    } catch (error) {
      logger.error('Error resetting category pages:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async resetJobDetailsPages(req, res) {
    try {
      const result = await bdjobsService.resetAllJobDetailsToNotVisited();
      res.json(result);
    } catch (error) {
      logger.error('Error resetting job details pages:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }
}

module.exports = new BdjobsController();
