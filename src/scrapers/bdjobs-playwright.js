const { chromium } = require('playwright');
const scraperCheckpointService = require('../services/scraperCheckpointService');
const { JOB_PORTALS } = require('../config/constants');

const CATEGORY_PATTERNS = [
  'Job', 'LIVE JOBS', 'VACANCIES', 'NEW JOBS', 'Deadline Tomorrow',
  'Internship Opportunity', 'Contractual Jobs', 'Part time Jobs', 'Overseas Jobs',
  'Work From Home', 'Fresher Jobs', 'Walk in Interview', 'Govt Jobs',
  'Private Jobs', 'Ngo Jobs', 'Bank Jobs', 'Teaching Jobs', 'Medical Jobs',
  'Engineering Jobs', 'Marketing Jobs', 'Sales Jobs', 'Accounting Jobs',
  'IT Jobs', 'HR Jobs', 'Logistics Jobs', 'Retail Jobs', 'Hospitality Jobs'
];

const JOB_DETAIL_PATTERN = 'https://hotjobs.bdjobs.com/jobs';

function isCategoryPage(text) {
  const textUpper = text.toUpperCase();
  return CATEGORY_PATTERNS.some(pattern => textUpper.includes(pattern.toUpperCase()));
}

function isJobDetailPage(url) {
  return url.includes(JOB_DETAIL_PATTERN) || url.includes('/h/details/');
}

function categorizeLink(link) {
  return {
    ...link,
    isCategory: isCategoryPage(link.text),
    isJobDetail: isJobDetailPage(link.href),
    category: isCategoryPage(link.text) ? 'category' : (isJobDetailPage(link.href) ? 'job_detail' : 'other')
  };
}

function getActivePageFromDOM() {
  const allBtns = Array.from(document.querySelectorAll('button'));
  const activeBtn = allBtns.find(btn => {
    const styles = window.getComputedStyle(btn);
    const bgColor = styles.backgroundColor;
    const textColor = styles.color;
    const hasBlueBg = bgColor.includes('14, 115, 169') || bgColor.includes('229, 115, 169') || bgColor.includes('9, 115, 169');
    const hasWhiteText = textColor.includes('255, 255, 255') || textColor.includes('256, 256, 256');
    return hasBlueBg && hasWhiteText;
  });
  return activeBtn ? activeBtn.textContent.trim() : null;
}

async function waitForPageStable(page, timeout = 5000) {
  await page.waitForTimeout(timeout);
}

async function clickNextButton(page, timeout = 5000) {
  try {
    const nextBtn = await page.$('button[aria-label="Next"]');
    if (!nextBtn) return { success: false, reason: 'No Next button found' };
    
    const isDisabled = await nextBtn.getAttribute('disabled');
    const isActuallyDisabled = await nextBtn.isDisabled();
    
    console.log(`Next button found, disabled attribute: ${isDisabled}, isDisabled(): ${isActuallyDisabled}`);
    
    if (isActuallyDisabled || isDisabled !== null) {
      return { success: false, reason: 'Next button is disabled (last page)' };
    }
    
    await nextBtn.click({ timeout });
    return { success: true };
  } catch (error) {
    return { success: false, reason: error.message };
  }
}

async function getLinks(url = 'https://bdjobs.com/h/', options = {}) {
  const {
    jobPortal = JOB_PORTALS.BDJOBS,
    saveCheckpoint = true,
    resumeFromCheckpoint = true,
    maxPages = 100,
    onPageComplete = null
  } = options;

  let checkpoint = null;
  let isResume = false;
  let startPage = 1;
  let allLinks = [];
  
  if (saveCheckpoint) {
    const result = await scraperCheckpointService.createCheckpoint(jobPortal, url, maxPages);
    checkpoint = result.checkpoint;
    isResume = result.isResume;
    
    if (isResume && resumeFromCheckpoint) {
      startPage = checkpoint.current_page + 1;
      const existingLinks = await scraperCheckpointService.getAllLinks(checkpoint._id);
      allLinks = existingLinks.map(categorizeLink);
      console.log(`Resuming from page ${startPage}, already have ${allLinks.length} links`);
    } else if (result.message === 'Already completed') {
      console.log('This URL has already been fully scraped');
      const existingLinks = await scraperCheckpointService.getAllLinks(checkpoint._id);
      return existingLinks.map(categorizeLink);
    }
  }

  const browser = await chromium.launch({ headless: true });
  const browserPage = await browser.newPage();
  
  try {
    console.log(`Loading ${url}...`);
    await browserPage.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await browserPage.waitForTimeout(3000);
    
    if (startPage > 1) {
      console.log(`Navigating to page ${startPage}...`);
      let currentPage = 1;
      while (currentPage < startPage) {
        const result = await clickNextButton(browserPage);
        if (!result.success) {
          console.log(`Failed to navigate to page ${currentPage + 1}: ${result.reason}`);
          break;
        }
        await browserPage.waitForTimeout(3000);
        currentPage++;
      }
    }
    
    let pageNum = startPage;
    let consecutiveFailures = 0;
    const maxConsecutiveFailures = 3;
    
    while (pageNum <= maxPages) {
      console.log(`\n=== Processing page ${pageNum} ===`);
      
      await waitForPageStable(browserPage, 2000);
      
      await browserPage.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      await browserPage.waitForTimeout(1500);
      
      for (let i = 0; i < 3; i++) {
        await browserPage.evaluate(() => {
          window.scrollBy(0, window.innerHeight);
        });
        await browserPage.waitForTimeout(800);
      }
      
      const pageLinks = await browserPage.evaluate(() => {
        return Array.from(document.querySelectorAll('a[href]')).map(a => ({
          text: a.textContent.trim().substring(0, 100),
          href: a.href
        })).filter(link => link.href && !link.href.startsWith('javascript:'));
      });
      
      const categorizedLinks = pageLinks.map(categorizeLink);
      allLinks.push(...categorizedLinks);
      console.log(`Found ${pageLinks.length} links on page ${pageNum}, total: ${allLinks.length}`);
      
      if (saveCheckpoint && checkpoint) {
        await scraperCheckpointService.updateProgress(
          checkpoint._id,
          pageNum,
          pageLinks.map(l => l.href),
          pageLinks.length
        );
        console.log(`Checkpoint saved for page ${pageNum}`);
      }
      
      if (onPageComplete) {
        await onPageComplete(pageNum, categorizedLinks);
      }
      
      consecutiveFailures = 0;
      
      const nextPageNum = pageNum + 1;
      console.log(`Looking for page ${nextPageNum} button...`);
      
      const nextBtn = await browserPage.$('button[aria-label="Next"]');
      if (!nextBtn) {
        console.log('No Next button found, checking for page number buttons...');
        
        let clicked = false;
        const pageButtons = await browserPage.$$('button');
        for (const btn of pageButtons) {
          try {
            const text = await btn.textContent();
            if (text && text.trim() === String(nextPageNum)) {
              const isDisabled = await btn.isDisabled();
              if (!isDisabled) {
                console.log(`Found page ${nextPageNum} button, clicking...`);
                await btn.click();
                await browserPage.waitForTimeout(3000);
                clicked = true;
                break;
              } else {
                console.log(`Page ${nextPageNum} button found but disabled`);
              }
            }
          } catch (e) {}
        }
        
        if (!clicked) {
          console.log('No more pages available, completing...');
          break;
        }
      } else {
        const isDisabled = await nextBtn.isDisabled();
        const disabledAttr = await nextBtn.getAttribute('disabled');
        
        if (isDisabled || disabledAttr !== null) {
          console.log('Next button is disabled (last page reached), completing gracefully...');
          break;
        }
        
        console.log(`Navigating to page ${nextPageNum} via Next button...`);
        try {
          await nextBtn.click({ timeout: 10000 });
          await browserPage.waitForTimeout(3000);
          
          const activePage = await browserPage.evaluate(getActivePageFromDOM);
          console.log(`After click - active page: ${activePage}`);
          
          if (activePage && activePage !== String(pageNum)) {
            pageNum++;
            console.log(`Successfully navigated to page ${pageNum}`);
            continue;
          } else {
            console.log('Active page did not change, trying page number button...');
            
            const pageButtons = await browserPage.$$('button');
            for (const btn of pageButtons) {
              try {
                const text = await btn.textContent();
                if (text && text.trim() === String(nextPageNum)) {
                  const btnIsDisabled = await btn.isDisabled();
                  if (!btnIsDisabled) {
                    await btn.click();
                    await browserPage.waitForTimeout(3000);
                    pageNum++;
                    console.log(`Navigated to page ${pageNum} via page number button`);
                    break;
                  }
                }
              } catch (e) {}
            }
            
            if (pageNum < nextPageNum) {
              consecutiveFailures++;
              console.log(`Consecutive failures: ${consecutiveFailures}`);
              if (consecutiveFailures >= maxConsecutiveFailures) {
                console.log('Max consecutive failures reached, stopping...');
                break;
              }
            } else {
              pageNum++;
            }
          }
        } catch (error) {
          console.log(`Failed to click Next button: ${error.message}`);
          consecutiveFailures++;
          if (consecutiveFailures >= maxConsecutiveFailures) {
            console.log('Max consecutive failures reached, stopping...');
            break;
          }
        }
      }
    }
    
    if (saveCheckpoint && checkpoint) {
      await scraperCheckpointService.markCompleted(checkpoint._id);
      console.log('Checkpoint marked as completed');
    }
    
    await browserPage.evaluate(() => {
      window.scrollTo(0, 0);
    });
    
    console.log(`\n=== SCRAPING COMPLETE ===`);
    console.log(`Total links collected: ${allLinks.length}`);
    console.log(`Categories: ${allLinks.filter(l => l.isCategory).length}`);
    console.log(`Job details: ${allLinks.filter(l => l.isJobDetail).length}`);
    console.log(`Other: ${allLinks.filter(l => l.category === 'other').length}`);
    
    return allLinks;
    
  } catch (error) {
    console.error(`Scraping error: ${error.message}`);
    
    if (saveCheckpoint && checkpoint) {
      await scraperCheckpointService.markFailed(checkpoint._id, error.message);
      console.log('Checkpoint marked as failed');
    }
    
    throw error;
  } finally {
    await browser.close();
  }
}

module.exports = { getLinks, CATEGORY_PATTERNS, isCategoryPage, isJobDetailPage, categorizeLink };
