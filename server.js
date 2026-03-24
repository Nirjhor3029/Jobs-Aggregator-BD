const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const Job = require('./models/Job');
const Page = require('./models/Page');
const JobDetailsPage = require('./models/JobDetailsPage');
const myjobsScraper = require('./scrapers/myjobs');
const bdjobsScraper = require('./scrapers/bdjobs');
const bdjobsPlaywright = require('./scrapers/bdjobs-playwright');

const app = express();
const PORT = process.env.PORT || 3002;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/job-aggregator';

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API: Get all jobs
app.get('/api/jobs', async (req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 }).limit(100);
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Get job stats
app.get('/api/stats', async (req, res) => {
  try {
    const totalJobs = await Job.countDocuments();
    const myjobsCount = await Job.countDocuments({ source: 'myjobs' });
    res.json({ totalJobs, myjobsCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Crawl and scrape myjobs
app.post('/api/crawl/myjobs', async (req, res) => {
  try {
    console.log('Starting myjobs crawl...');
    
    // Step 1: Crawl job links
    const jobLinks = await myjobsScraper.crawlJobLinks();
    
    if (jobLinks.length === 0) {
      return res.json({ 
        success: false, 
        message: 'No job links found. The site structure may have changed.',
        jobsFound: 0
      });
    }

    // Step 2: Scrape each job (limit to first 20 for demo)
    const linksToScrape = jobLinks.slice(0, 20);
    let scrapedCount = 0;
    let errorCount = 0;

    for (const link of linksToScrape) {
      try {
        // Check if job already exists
        const existingJob = await Job.findOne({ jobUrl: link });
        if (existingJob) {
          console.log(`Job already exists: ${link}`);
          continue;
        }

        const jobData = await myjobsScraper.scrapeJobDetails(link);
        if (jobData && jobData.title !== 'Unknown Title') {
          await Job.create(jobData);
          scrapedCount++;
          console.log(`Saved: ${jobData.title}`);
        }
      } catch (error) {
        errorCount++;
        console.error(`Error scraping ${link}:`, error.message);
      }
      
      // Small delay to be nice to the server
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    res.json({
      success: true,
      message: `Crawl completed! Found ${jobLinks.length} links, scraped ${scrapedCount} new jobs.`,
      totalLinks: jobLinks.length,
      scraped: scrapedCount,
      errors: errorCount
    });
  } catch (error) {
    console.error('Crawl error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Delete all jobs
app.delete('/api/jobs', async (req, res) => {
  try {
    await Job.deleteMany({});
    res.json({ success: true, message: 'All jobs deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Crawl bdjobs pages
app.post('/api/crawl/bdjobs', async (req, res) => {
  try {
    console.log('Starting bdjobs crawl...');
    
    // Step 1: Crawl initial page (bdjobs.com/h/)
    const initialLinks = await bdjobsScraper.crawlJobLinks();
    
    if (initialLinks.length === 0) {
      return res.json({ 
        success: false, 
        message: 'No links found from bdjobs.com/h/. The site structure may have changed.',
        linksFound: 0
      });
    }

    let totalLinksFound = 0;
    let newLinksStored = 0;
    let linksChecked = 0;
    let brokenLinksSkipped = 0;

    // Step 2: Store initial links to pages collection
    for (const link of initialLinks) {
      try {
        // Check if link is reachable before storing
        const isReachable = await bdjobsScraper.checkLinkReachability(link);
        if (!isReachable) {
          brokenLinksSkipped++;
          console.log(`[BDJOBS] Broken link skipped: ${link}`);
          continue;
        }

        // Check if page already exists
        const existingPage = await Page.findOne({ page_url: link });
        if (existingPage) {
          console.log(`[BDJOBS] Page already exists: ${link}`);
          continue;
        }

        // Get page content to determine type
        const pageContent = await bdjobsScraper.getPageContent(link);
        const pageType = bdjobsScraper.determinePageType(link, pageContent);

        // Store page to database
        await Page.create({
          job_portal: 'bdjobs',
          page_url: link,
          status: 'not_visited',
          page_type: pageType
        });

        newLinksStored++;
        console.log(`[BDJOBS] Stored new page: ${link} (${pageType})`);

        // If it's a salary details page, also store to JobDetailsPage collection
        if (pageType === 'salary_details') {
          const existingJobDetails = await JobDetailsPage.findOne({ page_url: link });
          if (!existingJobDetails) {
            await JobDetailsPage.create({
              job_portal: 'bdjobs',
              page_url: link,
              status: 'not_visited'
            });
            console.log(`[BDJOBS] Stored salary details page: ${link}`);
          }
        }

      } catch (error) {
        console.error(`[BDJOBS] Error processing link ${link}: ${error.message}`);
      }
      
      linksChecked++;
      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    totalLinksFound = initialLinks.length;

    res.json({
      success: true,
      message: `Crawl completed! Found ${totalLinksFound} links, stored ${newLinksStored} new pages, skipped ${brokenLinksSkipped} broken links.`,
      totalLinksFound,
      newLinksStored,
      brokenLinksSkipped,
      linksChecked
    });
  } catch (error) {
    console.error('Bdjobs crawl error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Get bdjobs crawl stats
app.get('/api/stats/bdjobs', async (req, res) => {
  try {
    const totalPages = await Page.countDocuments({ job_portal: 'bdjobs' });
    const notVisitedPages = await Page.countDocuments({ job_portal: 'bdjobs', status: 'not_visited' });
    const visitedPages = await Page.countDocuments({ job_portal: 'bdjobs', status: 'visited' });
    const failedPages = await Page.countDocuments({ job_portal: 'bdjobs', status: 'failed' });
    const salaryPages = await Page.countDocuments({ job_portal: 'bdjobs', page_type: 'salary_details' });
    const jobListingPages = await Page.countDocuments({ job_portal: 'bdjobs', page_type: 'job_listing' });
    
    const totalJobDetails = await JobDetailsPage.countDocuments({ job_portal: 'bdjobs' });
    const notVisitedJobDetails = await JobDetailsPage.countDocuments({ job_portal: 'bdjobs', status: 'not_visited' });
    
    res.json({
      totalPages,
      notVisitedPages,
      visitedPages,
      failedPages,
      salaryPages,
      jobListingPages,
      totalJobDetails,
      notVisitedJobDetails
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Process not visited pages (crawl more links)
app.post('/api/crawl/bdjobs/process', async (req, res) => {
  try {
    console.log('Processing not visited bdjobs pages...');
    
    // Get all not visited pages
    const notVisitedPages = await Page.find({ 
      job_portal: 'bdjobs', 
      status: 'not_visited' 
    }).limit(10); // Process 10 at a time
    
    if (notVisitedPages.length === 0) {
      return res.json({ 
        success: true, 
        message: 'No unvisited pages to process.',
        processed: 0
      });
    }

    let processedCount = 0;
    let newLinksFound = 0;
    let errors = 0;

    for (const page of notVisitedPages) {
      try {
        console.log(`[BDJOBS] Processing page: ${page.page_url}`);
        
        // Crawl links from this page
        const links = await bdjobsScraper.crawlJobLinks(page.page_url);
        
        // Update page status to visited
        page.status = 'visited';
        page.visited_at = new Date();
        page.links_found = links;
        await page.save();
        
        // Process found links
        for (const link of links) {
          try {
            // Check if link is reachable
            const isReachable = await bdjobsScraper.checkLinkReachability(link);
            if (!isReachable) {
              continue;
            }

            // Check if page already exists
            const existingPage = await Page.findOne({ page_url: link });
            if (existingPage) {
              continue;
            }

            // Get page content to determine type
            const pageContent = await bdjobsScraper.getPageContent(link);
            const pageType = bdjobsScraper.determinePageType(link, pageContent);

            // Store new page
            await Page.create({
              job_portal: 'bdjobs',
              page_url: link,
              status: 'not_visited',
              page_type: pageType
            });

            newLinksFound++;
            console.log(`[BDJOBS] Found new page: ${link} (${pageType})`);

            // If salary details page, store to JobDetailsPage
            if (pageType === 'salary_details') {
              const existingJobDetails = await JobDetailsPage.findOne({ page_url: link });
              if (!existingJobDetails) {
                await JobDetailsPage.create({
                  job_portal: 'bdjobs',
                  page_url: link,
                  status: 'not_visited'
                });
              }
            }

          } catch (linkError) {
            console.error(`[BDJOBS] Error processing link ${link}: ${linkError.message}`);
          }
          
          // Small delay between requests
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        processedCount++;
      } catch (error) {
        console.error(`[BDJOBS] Error processing page ${page.page_url}: ${error.message}`);
        page.status = 'failed';
        page.error_message = error.message;
        await page.save();
        errors++;
      }
    }

    res.json({
      success: true,
      message: `Processed ${processedCount} pages, found ${newLinksFound} new links.`,
      processed: processedCount,
      newLinksFound,
      errors
    });
  } catch (error) {
    console.error('Bdjobs processing error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Clear bdjobs data
app.delete('/api/bdjobs', async (req, res) => {
  try {
    await Page.deleteMany({ job_portal: 'bdjobs' });
    await JobDetailsPage.deleteMany({ job_portal: 'bdjobs' });
    res.json({ success: true, message: 'All bdjobs data cleared' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Get bdjobs links using Playwright
app.get('/api/links/bdjobs', async (req, res) => {
  try {
    const links = await bdjobsPlaywright.getLinks();
    res.json({ success: true, links, count: links.length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Crawl and categorize bdjobs pages
app.post('/api/crawl/bdjobs/categorize', async (req, res) => {
  try {
    console.log('Starting bdjobs categorization crawl...');
    
    // Get all links with categories
    const links = await bdjobsPlaywright.getLinks();
    
    let categoryPagesStored = 0;
    let jobDetailPagesStored = 0;
    let skippedNonCategory = 0;
    let alreadyExisted = 0;
    let errors = 0;

    for (const link of links) {
      try {
        // Only store category pages and job detail pages
        // Skip other pages (not matching category patterns and not job details)
        if (!link.isCategory && !link.isJobDetail) {
          skippedNonCategory++;
          continue;
        }

        if (link.isCategory) {
          // Check if category page already exists
          const existingPage = await Page.findOne({ page_url: link.href });
          if (existingPage) {
            alreadyExisted++;
          } else {
            // Store category page to pages collection with status 'not_visited'
            await Page.create({
              job_portal: 'bdjobs',
              page_url: link.href,
              status: 'not_visited',
              page_type: 'category',
              page_title: link.text
            });
            categoryPagesStored++;
            console.log(`[BDJOBS] Stored category page: ${link.href} - "${link.text}"`);
          }
        }

        if (link.isJobDetail) {
          // Check if job detail page already exists
          const existingJobDetails = await JobDetailsPage.findOne({ page_url: link.href });
          if (existingJobDetails) {
            alreadyExisted++;
          } else {
            // Store job detail page to JobDetailsPage collection with status 'not_visited'
            await JobDetailsPage.create({
              job_portal: 'bdjobs',
              page_url: link.href,
              status: 'not_visited'
            });
            jobDetailPagesStored++;
            console.log(`[BDJOBS] Stored job detail page: ${link.href}`);
          }
        }

      } catch (error) {
        console.error(`Error processing link ${link.href}: ${error.message}`);
        errors++;
      }
    }

    res.json({
      success: true,
      message: `Categorization completed! Found ${links.length} links, stored ${categoryPagesStored} category pages and ${jobDetailPagesStored} job detail pages.`,
      totalLinks: links.length,
      categoryPagesStored,
      jobDetailPagesStored,
      skippedNonCategory,
      alreadyExisted,
      errors
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Job Aggregator running on http://localhost:${PORT}`);
});
