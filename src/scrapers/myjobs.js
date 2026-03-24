const axios = require('axios');
const cheerio = require('cheerio');

const MYJOBS_CONFIG = {
  name: 'myjobs',
  baseUrl: 'https://myjobs.com.bd',
  listUrl: 'https://myjobs.com.bd/posted-jobs'
};

async function crawlJobLinks(url = MYJOBS_CONFIG.listUrl) {
  try {
    console.log(`[MYJOBS] Crawling: ${url}`);
    
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);
    const jobLinks = [];

    // Find all job links - myjobs uses various patterns
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href');
      if (href && (
        href.includes('/job-details/') ||
        href.includes('/job/') ||
        href.match(/\/posted-jobs\/\d+\//) ||
        href.match(/\/job\/\d+/)
      )) {
        let fullUrl = href;
        if (!href.startsWith('http')) {
          fullUrl = MYJOBS_CONFIG.baseUrl + (href.startsWith('/') ? '' : '/') + href;
        }
        // Remove query params and fragments for deduplication
        fullUrl = fullUrl.split('?')[0].split('#')[0];
        jobLinks.push(fullUrl);
      }
    });

    // Remove duplicates
    const uniqueLinks = [...new Set(jobLinks)];
    console.log(`[MYJOBS] Found ${uniqueLinks.length} job links`);
    
    return uniqueLinks;
  } catch (error) {
    console.error(`[MYJOBS] Crawling error: ${error.message}`);
    return [];
  }
}

async function scrapeJobDetails(jobUrl) {
  try {
    console.log(`[MYJOBS] Scraping: ${jobUrl}`);
    
    const response = await axios.get(jobUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);
    
    // Extract job data - myjobs.com.bd structure
    const title = $('h1').first().text().trim() || 
                  $('title').text().replace(/\s*[-|]\s*(myjobs\.com\.bd|MyJobs).*$/i, '').trim() ||
                  'Unknown Title';
    
    // Try to find company - look for common patterns
    let company = '';
    const companyEl = $('[class*="company"], [class*="employer"], .company-name, h5:contains("Company"), h5:contains("Organization")');
    if (companyEl.length) {
      company = companyEl.first().text().trim();
    } else {
      // Try finding company in job details table/list
      $('th, td, dt, dd, strong, b').each((i, el) => {
        const text = $(el).text().toLowerCase();
        if (text.includes('company') || text.includes('organization') || text.includes('employer')) {
          const next = $(el).next();
          if (next.length) {
            company = next.text().trim();
          }
        }
      });
    }
    
    // Try to find location
    let location = '';
    const locationEl = $('[class*="location"], .location, h5:contains("Location"), h5:contains("Place")');
    if (locationEl.length) {
      location = locationEl.first().text().trim();
    } else {
      $('th, td, dt, dd').each((i, el) => {
        const text = $(el).text().toLowerCase();
        if (text.includes('location') || text.includes('place') || text.includes('address')) {
          const next = $(el).next();
          if (next.length) {
            location = next.text().trim();
          }
        }
      });
    }
    
    // Try to find salary
    let salary = '';
    const salaryEl = $('[class*="salary"], .salary, h5:contains("Salary")');
    if (salaryEl.length) {
      salary = salaryEl.first().text().trim();
    }
    
    // Try to find deadline
    let deadline = '';
    const deadlineEl = $('[class*="deadline"], .deadline, h5:contains("Deadline")');
    if (deadlineEl.length) {
      deadline = deadlineEl.first().text().trim();
    } else {
      $('th, td, dt, dd').each((i, el) => {
        const text = $(el).text().toLowerCase();
        if (text.includes('deadline') || text.includes('last date') || text.includes('apply before')) {
          const next = $(el).next();
          if (next.length) {
            deadline = next.text().trim();
          }
        }
      });
    }
    
    // Try to find job type
    let jobType = '';
    const jobTypeEl = $('[class*="job-type"], .job-type, h5:contains("Type")');
    if (jobTypeEl.length) {
      jobType = jobTypeEl.first().text().trim();
    }
    
    // Get description - try main content area
    let description = '';
    const descSelectors = [
      '.job-description', 
      '[class*="description"]', 
      'article', 
      '.content',
      '.jpl-job-details-description',
      '.jpl-job-content'
    ];
    
    for (const sel of descSelectors) {
      const el = $(sel);
      if (el.length && el.text().trim().length > 50) {
        description = el.text().trim().substring(0, 3000);
        break;
      }
    }
    
    // If no description found, try to get main content
    if (!description) {
      description = $('main, .container').first().text().trim().substring(0, 3000);
    }

    return {
      title,
      company: company.replace(/\n/g, ' ').trim(),
      location: location.replace(/\n/g, ' ').trim(),
      salary: salary.replace(/\n/g, ' ').trim(),
      jobType: jobType.replace(/\n/g, ' ').trim(),
      deadline: deadline.replace(/\n/g, ' ').trim(),
      description,
      source: 'myjobs',
      jobUrl
    };
  } catch (error) {
    console.error(`[MYJOBS] Scraping error for ${jobUrl}: ${error.message}`);
    return null;
  }
}

module.exports = {
  crawlJobLinks,
  scrapeJobDetails,
  config: MYJOBS_CONFIG
};
