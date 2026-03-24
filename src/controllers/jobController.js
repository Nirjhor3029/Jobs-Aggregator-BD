const jobService = require('../services/jobService');
const myjobsService = require('../services/myjobsService');
const logger = require('../utils/logger');

class JobController {
  async getAllJobs(req, res) {
    try {
      const { limit, source } = req.query;
      const jobs = await jobService.getAllJobs({
        limit: parseInt(limit) || 100,
        source: source || null
      });
      res.json(jobs);
    } catch (error) {
      logger.error('Error fetching jobs:', error);
      res.status(500).json({ error: error.message });
    }
  }

  async getStats(req, res) {
    try {
      const stats = await jobService.getStats();
      res.json(stats);
    } catch (error) {
      logger.error('Error fetching job stats:', error);
      res.status(500).json({ error: error.message });
    }
  }

  async crawlMyjobs(req, res) {
    try {
      logger.info('Starting myjobs crawl...');
      const result = await myjobsService.crawlAndScrapeJobs();
      res.json(result);
    } catch (error) {
      logger.error('Myjobs crawl error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  }

  async deleteAllJobs(req, res) {
    try {
      const { source } = req.query;
      await jobService.deleteAllJobs(source || null);
      res.json({ success: true, message: 'Jobs deleted successfully' });
    } catch (error) {
      logger.error('Error deleting jobs:', error);
      res.status(500).json({ error: error.message });
    }
  }
}

module.exports = new JobController();
