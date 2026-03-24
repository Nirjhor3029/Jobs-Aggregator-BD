const Job = require('../models/Job');
const { JOB_PORTALS } = require('../config/constants');
const logger = require('../utils/logger');

class JobService {
  async getAllJobs(options = {}) {
    const { limit = 100, sort = { createdAt: -1 }, source = null } = options;
    
    const query = source ? { source } : {};
    return Job.find(query).sort(sort).limit(limit);
  }

  async getJobByUrl(jobUrl) {
    return Job.findOne({ jobUrl });
  }

  async createJob(jobData) {
    const existing = await this.getJobByUrl(jobData.jobUrl);
    if (existing) {
      logger.debug(`Job already exists: ${jobData.jobUrl}`);
      return null;
    }

    const job = await Job.create(jobData);
    logger.info(`Created job: ${job.title}`);
    return job;
  }

  async deleteAllJobs(source = null) {
    const query = source ? { source } : {};
    const result = await Job.deleteMany(query);
    logger.info(`Deleted ${result.deletedCount} jobs`);
    return result;
  }

  async getStats() {
    const totalJobs = await Job.countDocuments();
    const myjobsCount = await Job.countDocuments({ source: JOB_PORTALS.MYJOBS });
    const bdjobsCount = await Job.countDocuments({ source: JOB_PORTALS.BDJOBS });

    return {
      totalJobs,
      myjobsCount,
      bdjobsCount
    };
  }
}

module.exports = new JobService();
