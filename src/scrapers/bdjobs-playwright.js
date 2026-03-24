const { chromium } = require('playwright');

// Category patterns for recognizing category pages
const CATEGORY_PATTERNS = [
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
];

// Pattern for job detail pages
const JOB_DETAIL_PATTERN = 'https://hotjobs.bdjobs.com/jobs';

function isCategoryPage(text) {
  const textUpper = text.toUpperCase();
  return CATEGORY_PATTERNS.some(pattern => textUpper.includes(pattern.toUpperCase()));
}

function isJobDetailPage(url) {
  return url.includes(JOB_DETAIL_PATTERN) || url.includes('/h/details/');
}

async function getLinks(url = 'https://bdjobs.com/h/') {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  try {
    console.log(`Loading ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    
    // Wait for dynamic content to load
    await page.waitForTimeout(3000);
    
    // Scroll down to trigger lazy loading
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    
    // Wait for more content after scrolling
    await page.waitForTimeout(2000);
    
    // Scroll up and down multiple times to load all lazy content
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight);
      });
      await page.waitForTimeout(1000);
    }
    
    // Scroll back to top
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    
    // Wait a bit more
    await page.waitForTimeout(1000);
    
    // Get all links
    const links = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a[href]')).map(a => ({
        text: a.textContent.trim().substring(0, 100),
        href: a.href
      })).filter(link => link.href && !link.href.startsWith('javascript:'));
    });
    
    // Categorize links
    const categorizedLinks = links.map(link => ({
      ...link,
      isCategory: isCategoryPage(link.text),
      isJobDetail: isJobDetailPage(link.href),
      category: isCategoryPage(link.text) ? 'category' : (isJobDetailPage(link.href) ? 'job_detail' : 'other')
    }));
    
    console.log(`Found ${links.length} links`);
    console.log(`Categories: ${categorizedLinks.filter(l => l.isCategory).length}`);
    console.log(`Job details: ${categorizedLinks.filter(l => l.isJobDetail).length}`);
    
    return categorizedLinks;
  } finally {
    await browser.close();
  }
}

module.exports = { getLinks, CATEGORY_PATTERNS, isCategoryPage, isJobDetailPage };