const jobService = require('./jobService');
const myjobsScraper = require('../scrapers/myjobs');
const { JOB_PORTALS, CRAWL_LIMITS } = require('../config/constants');
const logger = require('../utils/logger');

class MyjobsService {
  async crawlAndScrapeJobs() {
    logger.info('Starting myjobs crawl');
    
    const jobLinks = await myjobsScraper.crawlJobLinks();
    
    if (jobLinks.length === 0) {
      return {
        success: false,
        message: 'No job links found. The site structure may have changed.',
        jobsFound: 0
      };
    }

    const linksToScrape = jobLinks.slice(0, CRAWL_LIMITS.JOBS_PER_CRAWL);
    let scrapedCount = 0;
    let errorCount = 0;

    for (const link of linksToScrape) {
      try {
        const existingJob = await jobService.getJobByUrl(link);
        if (existingJob) {
          logger.debug(`Job already exists: ${link}`);
          continue;
        }

        const jobData = await myjobsScraper.scrapeJobDetails(link);
        
        if (jobData && jobData.title !== 'Unknown Title') {
          const job = await jobService.createJob({
            ...jobData,
            source: JOB_PORTALS.MYJOBS
          });
          
          if (job) {
            scrapedCount++;
            logger.debug(`Saved: ${jobData.title}`);
          }
        }
      } catch (error) {
        errorCount++;
        logger.error(`Error scraping ${link}:`, error);
      }
      
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    return {
      success: true,
      message: `Crawl completed! Found ${jobLinks.length} links, scraped ${scrapedCount} new jobs.`,
      totalLinks: jobLinks.length,
      scraped: scrapedCount,
      errors: errorCount
    };
  }
}

module.exports = new MyjobsService();
