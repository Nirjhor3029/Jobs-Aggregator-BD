const { pageService, jobDetailsPageService } = require('./pageService');
const bdjobsScraper = require('../scrapers/bdjobs');
const bdjobsPlaywrightScraper = require('../scrapers/bdjobs-playwright');
const { JOB_PORTALS, PAGE_STATUS, PAGE_TYPE, CRAWL_LIMITS } = require('../config/constants');
const { categorizeLink, determinePageType, isJobDetailsPage } = require('../utils/helpers');
const logger = require('../utils/logger');

class BdjobsService {
  async getLinksFromHomepage() {
    logger.info('Fetching links from bdjobs.com/h/ using Playwright');
    const links = await bdjobsPlaywrightScraper.getLinks();
    return links.map(categorizeLink);
  }

  async crawlAndCategorize() {
    logger.info('Starting bdjobs crawl and categorization');
    
    const links = await this.getLinksFromHomepage();
    
    let categoryPagesStored = 0;
    let jobDetailPagesStored = 0;
    let skippedNonCategory = 0;
    let alreadyExisted = 0;
    let errors = 0;

    for (const link of links) {
      try {
        if (!link.isCategory && !link.isJobDetail) {
          skippedNonCategory++;
          continue;
        }

        if (link.isCategory) {
          const { created } = await pageService.createPage({
            job_portal: JOB_PORTALS.BDJOBS,
            page_url: link.href,
            page_title: link.text,
            status: PAGE_STATUS.NOT_VISITED,
            page_type: PAGE_TYPE.CATEGORY
          });

          if (created) {
            categoryPagesStored++;
            logger.debug(`Stored category: ${link.href} - "${link.text}"`);
          } else {
            alreadyExisted++;
          }
        }

        if (link.isJobDetail) {
          const { created } = await jobDetailsPageService.create({
            job_portal: JOB_PORTALS.BDJOBS,
            page_url: link.href,
            status: PAGE_STATUS.NOT_VISITED
          });

          if (created) {
            jobDetailPagesStored++;
            logger.debug(`Stored job detail: ${link.href}`);
          } else {
            alreadyExisted++;
          }
        }

      } catch (error) {
        logger.error(`Error processing link ${link.href}:`, error);
        errors++;
      }
    }

    return {
      success: true,
      totalLinks: links.length,
      categoryPagesStored,
      jobDetailPagesStored,
      skippedNonCategory,
      alreadyExisted,
      errors
    };
  }

  async processNotVisitedPages() {
    logger.info('Processing not visited bdjobs pages');
    
    const notVisitedPages = await pageService.getNotVisitedPages(JOB_PORTALS.BDJOBS, CRAWL_LIMITS.PAGES_PER_BATCH);
    
    if (notVisitedPages.length === 0) {
      return { success: true, processed: 0, newLinksFound: 0 };
    }

    let processedCount = 0;
    let newLinksFound = 0;
    let errors = 0;

    for (const page of notVisitedPages) {
      try {
        logger.debug(`Processing: ${page.page_url}`);
        
        const links = await bdjobsScraper.crawlJobLinks(page.page_url);
        
        await pageService.updatePageStatus(page.page_url, PAGE_STATUS.VISITED, {
          links_found: links
        });

        for (const link of links) {
          try {
            const isReachable = await bdjobsScraper.checkLinkReachability(link);
            if (!isReachable) continue;

            const exists = await pageService.pageExists(link);
            if (exists) continue;

            const pageContent = await bdjobsScraper.getPageContent(link);
            const pageType = determinePageType(link, pageContent);

            const { created } = await pageService.createPage({
              job_portal: JOB_PORTALS.BDJOBS,
              page_url: link,
              status: PAGE_STATUS.NOT_VISITED,
              page_type: pageType
            });

            if (created) {
              newLinksFound++;
              logger.debug(`Found new page: ${link} (${pageType})`);
            }

            if (pageType === PAGE_TYPE.SALARY_DETAILS) {
              await jobDetailsPageService.create({
                job_portal: JOB_PORTALS.BDJOBS,
                page_url: link,
                status: PAGE_STATUS.NOT_VISITED
              });
            }

          } catch (linkError) {
            logger.error(`Error processing link ${link}:`, linkError);
          }
          
          await new Promise(resolve => setTimeout(resolve, CRAWL_LIMITS.REQUEST_DELAY_MS / 2));
        }
        
        processedCount++;
      } catch (error) {
        logger.error(`Error processing page ${page.page_url}:`, error);
        await pageService.updatePageStatus(page.page_url, PAGE_STATUS.FAILED, {
          error_message: error.message
        });
        errors++;
      }
    }

    return {
      success: true,
      processed: processedCount,
      newLinksFound,
      errors
    };
  }

  async getStats() {
    const pageStats = await pageService.getStats(JOB_PORTALS.BDJOBS);
    const jobDetailsStats = await jobDetailsPageService.getStats(JOB_PORTALS.BDJOBS);
    
    return {
      ...pageStats,
      ...jobDetailsStats
    };
  }

  async crawlCategoryPages() {
    logger.info('Crawling category pages to find job detail URLs');
    
    const notVisitedCategoryPages = await pageService.getNotVisitedPages(
      JOB_PORTALS.BDJOBS, 
      CRAWL_LIMITS.PAGES_PER_BATCH
    );
    
    if (notVisitedCategoryPages.length === 0) {
      return { success: true, processed: 0, newJobDetailsFound: 0, message: 'No category pages to crawl' };
    }

    let processedCount = 0;
    let newJobDetailsFound = 0;
    let skippedDuplicate = 0;
    let errors = 0;

    for (const page of notVisitedCategoryPages) {
      try {
        logger.debug(`Crawling category page: ${page.page_url}`);
        
        const links = await bdjobsScraper.crawlJobLinks(page.page_url);
        
        await pageService.updatePageStatus(page.page_url, PAGE_STATUS.VISITED, {
          links_found: links
        });

        for (const link of links) {
          try {
            if (!isJobDetailsPage(link)) continue;

            const exists = await jobDetailsPageService.exists(link);
            if (exists) {
              skippedDuplicate++;
              continue;
            }

            const isReachable = await bdjobsScraper.checkLinkReachability(link);
            if (!isReachable) continue;

            const { created } = await jobDetailsPageService.create({
              job_portal: JOB_PORTALS.BDJOBS,
              page_url: link,
              status: PAGE_STATUS.NOT_VISITED
            });

            if (created) {
              newJobDetailsFound++;
              logger.debug(`Found new job details page: ${link}`);
            }

          } catch (linkError) {
            logger.error(`Error processing link ${link}:`, linkError);
          }
          
          await new Promise(resolve => setTimeout(resolve, CRAWL_LIMITS.REQUEST_DELAY_MS / 2));
        }
        
        processedCount++;
      } catch (error) {
        logger.error(`Error crawling category page ${page.page_url}:`, error);
        await pageService.updatePageStatus(page.page_url, PAGE_STATUS.FAILED, {
          error_message: error.message
        });
        errors++;
      }
    }

    return {
      success: true,
      processed: processedCount,
      newJobDetailsFound,
      skippedDuplicate,
      errors,
      message: `Processed ${processedCount} category pages, found ${newJobDetailsFound} new job detail URLs`
    };
  }

  async clearAllData() {
    await pageService.deleteAllPages(JOB_PORTALS.BDJOBS);
    await jobDetailsPageService.deleteAll(JOB_PORTALS.BDJOBS);
    return { success: true, message: 'All bdjobs data cleared' };
  }

  async resetCategoryPagesToNotVisited() {
    const result = await pageService.resetAllPagesToNotVisited(JOB_PORTALS.BDJOBS);
    return { 
      success: true, 
      message: `Reset ${result.modifiedCount} category pages to not_visited`,
      resetCount: result.modifiedCount 
    };
  }

  async resetAllJobDetailsToNotVisited() {
    const result = await pageService.resetAllJobDetailsToNotVisited(JOB_PORTALS.BDJOBS);
    return { 
      success: true, 
      message: `Reset ${result.modifiedCount} job details pages to not_visited`,
      resetCount: result.modifiedCount 
    };
  }
}

module.exports = new BdjobsService();
