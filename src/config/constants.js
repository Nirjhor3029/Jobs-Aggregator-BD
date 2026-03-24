module.exports = {
  PORT: process.env.PORT || 3002,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/job-aggregator',
  
  JOB_PORTALS: {
    BDJOBS: 'bdjobs',
    MYJOBS: 'myjobs'
  },

  PAGE_STATUS: {
    NOT_VISITED: 'not_visited',
    VISITED: 'visited',
    FAILED: 'failed'
  },

  PAGE_TYPE: {
    CATEGORY: 'category',
    JOB_DETAIL: 'job_detail',
    SALARY_DETAILS: 'salary_details',
    JOB_LISTING: 'job_listing',
    OTHER: 'other',
    UNKNOWN: 'unknown'
  },

  CRAWL_LIMITS: {
    JOBS_PER_CRAWL: 20,
    PAGES_PER_BATCH: 10,
    REQUEST_DELAY_MS: 300,
    PAGE_TIMEOUT_MS: 30000
  },

  BDJOBS_URLS: {
    BASE: 'https://bdjobs.com',
    HOME: 'https://bdjobs.com/h/',
    HOT_JOBS: 'https://hotjobs.bdjobs.com/jobs'
  },

  CATEGORY_PATTERNS: [
    'Job',
    'LIVE JOBS',
    'VACANCIES',
    'NEW JOBS',
    'Deadline Tomorrow',
    'Internship Opportunity',
    'Contractual Jobs',
    'Part time Jobs',
    'Overseas Jobs',
    'Work From Home',
    'Fresher Jobs',
    'Walk in Interview',
    'Govt Jobs',
    'Private Jobs',
    'Ngo Jobs',
    'Bank Jobs',
    'Teaching Jobs',
    'Medical Jobs',
    'Engineering Jobs',
    'Marketing Jobs',
    'Sales Jobs',
    'Accounting Jobs',
    'IT Jobs',
    'HR Jobs',
    'Logistics Jobs',
    'Retail Jobs',
    'Hospitality Jobs'
  ],

  HEADLESS_BROWSER: true,
  NETWORK_TIMEOUT: 30000,
  PAGE_WAIT_DELAY: 2000
};
