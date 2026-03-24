const axios = require('axios');
const cheerio = require('cheerio');

const BDJOBS_CONFIG = {
  name: 'bdjobs',
  baseUrl: 'https://bdjobs.com',
  listUrl: 'https://bdjobs.com/h/'
};

// Check if a link is reachable
async function checkLinkReachability(url, timeout = 10000) {
  try {
    const response = await axios.head(url, {
      timeout,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      validateStatus: function (status) {
        return status >= 200 && status < 600;
      }
    });
    return response.status >= 200 && response.status < 400;
  } catch (error) {
    console.log(`[BDJOBS] Link check failed for ${url}: ${error.message}`);
    return false;
  }
}

// Crawl job links from a given URL
async function crawlJobLinks(url = BDJOBS_CONFIG.listUrl) {
  try {
    console.log(`[BDJOBS] Crawling: ${url}`);
    
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);
    const links = [];

    // Find all anchor tags with href
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href');
      if (href && href.trim() !== '' && !href.startsWith('#') && !href.startsWith('javascript:')) {
        let fullUrl = href;
        
        // Handle relative URLs
        if (!href.startsWith('http')) {
          if (href.startsWith('/')) {
            fullUrl = BDJOBS_CONFIG.baseUrl + href;
          } else {
            fullUrl = BDJOBS_CONFIG.baseUrl + '/' + href;
          }
        }
        
        // Remove query params and fragments for deduplication
        fullUrl = fullUrl.split('?')[0].split('#')[0];
        
        // Only keep bdjobs.com links
        if (fullUrl.includes('bdjobs.com')) {
          links.push(fullUrl);
        }
      }
    });

    // Remove duplicates
    const uniqueLinks = [...new Set(links)];
    console.log(`[BDJOBS] Found ${uniqueLinks.length} links from ${url}`);
    
    return uniqueLinks;
  } catch (error) {
    console.error(`[BDJOBS] Crawling error: ${error.message}`);
    return [];
  }
}

// Determine page type based on URL patterns and content
function determinePageType(url, htmlContent = '') {
  const urlLower = url.toLowerCase();
  
  // Check URL patterns for salary details
  if (urlLower.includes('salary') || 
      urlLower.includes('pay-scale') || 
      urlLower.includes('payscale') ||
      urlLower.includes('compensation')) {
    return 'salary_details';
  }
  
  // Check URL patterns for job listing pages
  if (urlLower.includes('job-list') || 
      urlLower.includes('joblisting') || 
      urlLower.includes('search') ||
      urlLower.includes('jobs') ||
      urlLower.includes('career') ||
      urlLower.match(/\/h\/?$/)) {
    return 'job_listing';
  }
  
  // If we have HTML content, check for specific patterns
  if (htmlContent) {
    const $ = cheerio.load(htmlContent);
    
    // Check for salary-related content
    const salaryKeywords = ['salary', 'pay scale', 'compensation', 'বেতন', 'প্রতি মাস'];
    const pageText = $('body').text().toLowerCase();
    
    for (const keyword of salaryKeywords) {
      if (pageText.includes(keyword) && 
          (pageText.includes('details') || pageText.includes('information') || pageText.includes('report'))) {
        return 'salary_details';
      }
    }
    
    // Check for job listing patterns
    const jobListIndicators = ['job title', 'company name', 'apply now', 'view details', '职位'];
    let jobListCount = 0;
    
    for (const indicator of jobListIndicators) {
      if (pageText.includes(indicator)) {
        jobListCount++;
      }
    }
    
    if (jobListCount >= 2) {
      return 'job_listing';
    }
  }
  
  return 'other';
}

// Get page content for analysis
async function getPageContent(url) {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 30000
    });
    return response.data;
  } catch (error) {
    console.error(`[BDJOBS] Error fetching page content: ${error.message}`);
    return null;
  }
}

module.exports = {
  crawlJobLinks,
  checkLinkReachability,
  determinePageType,
  getPageContent,
  config: BDJOBS_CONFIG
};