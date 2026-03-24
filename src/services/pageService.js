const Page = require('../models/Page');
const JobDetailsPage = require('../models/JobDetailsPage');
const { PAGE_STATUS, PAGE_TYPE, JOB_PORTALS } = require('../config/constants');
const logger = require('../utils/logger');

class PageService {
  async getPageByUrl(pageUrl) {
    return Page.findOne({ page_url: pageUrl });
  }

  async pageExists(pageUrl) {
    const page = await this.getPageByUrl(pageUrl);
    return !!page;
  }

  async createPage(pageData) {
    const existing = await this.getPageByUrl(pageData.page_url);
    if (existing) {
      return { page: existing, created: false };
    }

    const page = await Page.create({
      job_portal: pageData.job_portal,
      page_url: pageData.page_url,
      page_title: pageData.page_title || null,
      status: pageData.status || PAGE_STATUS.NOT_VISITED,
      page_type: pageData.page_type || PAGE_TYPE.UNKNOWN
    });

    logger.debug(`Created page: ${pageData.page_url}`);
    return { page, created: true };
  }

  async updatePageStatus(pageUrl, status, additionalData = {}) {
    const updateData = {
      status,
      ...additionalData
    };

    if (status === PAGE_STATUS.VISITED) {
      updateData.visited_at = new Date();
    }

    return Page.findOneAndUpdate(
      { page_url: pageUrl },
      updateData,
      { new: true }
    );
  }

  async getNotVisitedPages(jobPortal, limit = 10) {
    return Page.find({
      job_portal: jobPortal,
      status: PAGE_STATUS.NOT_VISITED
    }).limit(limit);
  }

  async getStats(jobPortal) {
    const [totalPages, notVisitedPages, visitedPages, failedPages] = await Promise.all([
      Page.countDocuments({ job_portal: jobPortal }),
      Page.countDocuments({ job_portal: jobPortal, status: PAGE_STATUS.NOT_VISITED }),
      Page.countDocuments({ job_portal: jobPortal, status: PAGE_STATUS.VISITED }),
      Page.countDocuments({ job_portal: jobPortal, status: PAGE_STATUS.FAILED })
    ]);

    const [salaryPages, jobListingPages] = await Promise.all([
      Page.countDocuments({ job_portal: jobPortal, page_type: PAGE_TYPE.SALARY_DETAILS }),
      Page.countDocuments({ job_portal: jobPortal, page_type: PAGE_TYPE.JOB_LISTING })
    ]);

    return {
      totalPages,
      notVisitedPages,
      visitedPages,
      failedPages,
      salaryPages,
      jobListingPages
    };
  }

  async deleteAllPages(jobPortal) {
    const result = await Page.deleteMany({ job_portal });
    logger.info(`Deleted ${result.deletedCount} pages for ${jobPortal}`);
    return result;
  }

  async resetAllPagesToNotVisited(jobPortal) {
    const result = await Page.updateMany(
      { job_portal: jobPortal },
      { status: PAGE_STATUS.NOT_VISITED, visited_at: null }
    );
    logger.info(`Reset ${result.modifiedCount} pages to not_visited for ${jobPortal}`);
    return result;
  }

  async resetAllJobDetailsToNotVisited(jobPortal) {
    const result = await JobDetailsPage.updateMany(
      { job_portal: jobPortal },
      { status: PAGE_STATUS.NOT_VISITED, scraped_at: null }
    );
    logger.info(`Reset ${result.modifiedCount} job details pages to not_visited for ${jobPortal}`);
    return result;
  }
}

class JobDetailsPageService {
  async getByUrl(pageUrl) {
    return JobDetailsPage.findOne({ page_url: pageUrl });
  }

  async exists(pageUrl) {
    const page = await this.getByUrl(pageUrl);
    return !!page;
  }

  async create(pageData) {
    const existing = await this.getByUrl(pageData.page_url);
    if (existing) {
      return { page: existing, created: false };
    }

    const page = await JobDetailsPage.create({
      job_portal: pageData.job_portal,
      page_url: pageData.page_url,
      job_id: pageData.job_id || null,
      status: PAGE_STATUS.NOT_VISITED
    });

    logger.debug(`Created job details page: ${pageData.page_url}`);
    return { page, created: true };
  }

  async getStats(jobPortal) {
    const [total, notVisited] = await Promise.all([
      JobDetailsPage.countDocuments({ job_portal: jobPortal }),
      JobDetailsPage.countDocuments({ job_portal: jobPortal, status: PAGE_STATUS.NOT_VISITED })
    ]);

    return { totalJobDetails: total, notVisitedJobDetails: notVisited };
  }

  async deleteAll(jobPortal) {
    const result = await JobDetailsPage.deleteMany({ job_portal });
    logger.info(`Deleted ${result.deletedCount} job details pages for ${jobPortal}`);
    return result;
  }
}

module.exports = {
  pageService: new PageService(),
  jobDetailsPageService: new JobDetailsPageService()
};
