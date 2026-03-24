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
  'Fresher Jobs'
];

// Pattern for job detail pages
const JOB_DETAIL_PATTERN = 'https://hotjobs.bdjobs.com/jobs';

function isCategoryPage(text) {
  const textUpper = text.toUpperCase();
  return CATEGORY_PATTERNS.some(pattern => textUpper.includes(pattern.toUpperCase()));
}

function isJobDetailPage(url) {
  return url.includes(JOB_DETAIL_PATTERN);
}

async function getLinks(url = 'https://bdjobs.com/h/') {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  try {
    console.log(`Loading ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    
    // Wait a bit for any dynamic content
    await page.waitForTimeout(2000);
    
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