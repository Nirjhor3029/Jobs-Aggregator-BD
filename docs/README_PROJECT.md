# Job Aggregator - Project Documentation

## Overview

A job aggregator that crawls job listings from multiple job portals (primarily BDJobs.com) using Playwright for browser automation, stores data in MongoDB, and provides a RESTful API.

## Supported Job Portals

- **BDJobs** (bdjobs.com) - Primary source
- **MyJobs** (myjobs.com) - Secondary source

---

## Project Structure

```
job-aggregator/
├── src/
│   ├── app.js                    # Express app configuration
│   ├── config/
│   │   ├── constants.js          # App constants (portals, status, limits)
│   │   └── database.js           # MongoDB connection
│   ├── models/
│   │   ├── Job.js                # Scraped job data (title, company, etc.)
│   │   ├── Page.js               # Category pages to crawl
│   │   ├── JobDetailsPage.js     # Individual job listing URLs
│   │   └── ScraperCheckpoint.js  # Checkpoint tracking for resumable crawls
│   ├── services/
│   │   ├── bdjobsService.js      # BDJobs business logic
│   │   ├── jobService.js         # Job CRUD operations
│   │   ├── pageService.js        # Page management
│   │   ├── jobDetailsPageService.js
│   │   ├── scraperCheckpointService.js  # Checkpoint system
│   │   └── myjobsService.js      # MyJobs business logic
│   ├── scrapers/
│   │   ├── bdjobs.js             # Basic BDJobs scraper (Puppeteer)
│   │   └── bdjobs-playwright.js  # Playwright scraper with checkpoint support
│   ├── controllers/
│   │   ├── bdjobsController.js   # BDJobs API controllers
│   │   └── jobController.js      # Jobs API controllers
│   ├── routes/
│   │   ├── bdjobs.js             # BDJobs routes
│   │   └── jobs.js               # Jobs routes
│   └── utils/
│       ├── logger.js             # Winston logger
│       └── helpers.js            # Utility functions
├── public/
│   └── index.html                # Web UI
├── data/
│   └── scraped/                  # JSON backup files (per page)
├── docs/                         # Documentation
└── package.json
```

---

## MongoDB Collections

### 1. Jobs Collection
Stores scraped job details (title, company, salary, etc.)

```javascript
{
  _id: ObjectId,
  title: String,           // Job title
  company: String,         // Company name
  location: String,        // Job location
  salary: String,          // Salary range
  jobType: String,         // Full-time/Part-time
  postedDate: String,      // Posted date
  deadline: String,       // Application deadline
  description: String,    // Job description
  requirements: String,   // Job requirements
  source: String,          // 'bdjobs' or 'myjobs'
  jobUrl: String,          // Unique job URL
  hash: String,            // MD5 hash for deduplication
  createdAt: Date
}
```

### 2. Pages Collection
Stores category pages to be crawled.

```javascript
{
  _id: ObjectId,
  job_portal: String,      // 'bdjobs' or 'myjobs'
  page_url: String,        // Full URL
  page_title: String,     // Page title
  status: String,         // 'not_visited', 'visited', 'failed'
  page_type: String,      // 'category', 'job_detail', etc.
  visited_at: Date,
  error_message: String,
  links_found: [String], // URLs found on this page
  created_at: Date,
  updated_at: Date
}
```

### 3. JobDetailsPages Collection
Stores individual job listing URLs (not the full job data).

```javascript
{
  _id: ObjectId,
  job_portal: String,     // 'bdjobs' or 'myjobs'
  page_url: String,       // Job listing URL
  status: String,        // 'not_visited', 'visited', 'failed'
  job_id: String,
  scraped_at: Date,
  error_message: String,
  created_at: Date,
  updated_at: Date
}
```

### 4. ScraperCheckpoints Collection
Tracks scraping progress for resumable crawls.

```javascript
{
  _id: ObjectId,
  job_portal: String,            // 'bdjobs' or 'myjobs'
  source_url: String,            // Original URL being scraped
  url_hash: String,             // MD5 hash of URL
  status: String,               // 'in_progress', 'completed', 'failed', 'paused'
  current_page: Number,         // Last completed page
  total_pages: Number,          // Expected total pages
  total_links_collected: Number,// Total links found
  pages_completed: [{
    page_number: Number,
    links_count: Number,
    links: [String],
    scraped_at: Date
  }],
  error_message: String,
  started_at: Date,
  updated_at: Date,
  completed_at: Date
}
```

---

## Crawling Flow

### Traditional Flow (Old Method)

```
1. Get category pages from Pages collection (status: not_visited)
2. For each page:
   a. Scrape all links from the page
   b. Update page status to 'visited'
   c. Save found links to Pages collection (if category)
   d. Save job URLs to JobDetailsPages collection
3. Get job URLs from JobDetailsPages (status: not_visited)
4. For each job URL:
   a. Scrape full job details
   b. Save to Jobs collection
```

### Checkpoint-Aware Flow (New Method - Recommended)

```
1. Check for existing checkpoint for the URL
2. If exists and 'completed' → Return existing data
3. If exists and 'in_progress' → Resume from last page
4. If new → Start fresh

During crawl (per page):
   a. Scrape links from page
   b. Save to JSON file (data/scraped/{hash}_page_{n}.json)
   c. Save job URLs to JobDetailsPages collection (MongoDB)
   d. Update checkpoint (current_page, total_links)

After completion:
   a. Mark checkpoint as 'completed'
   b. Return all collected links
```

---

## Data Storage Strategy

### JSON Files (Backup)
- Location: `data/scraped/`
- Filename: `{url_hash}_page_{page_number}.json`
- Contents: `{ page_number, links, links_count, scraped_at }`
- Purpose: Backup/recovery if MongoDB fails

### MongoDB (Primary)
- Real-time storage during crawl
- `JobDetailsPages` - Job listing URLs found
- `ScraperCheckpoints` - Progress tracking
- `Jobs` - Full scraped job data

---

## Checkpoint System

### Why Checkpoint System?

1. **Crash Recovery** - If scraper crashes, resume from last completed page
2. **Progress Tracking** - Know exactly where scraping stopped
3. **No Data Loss** - Each page saved to JSON immediately
4. **Graceful Completion** - Detect last page and exit cleanly

### Checkpoint Flow

```
Start Crawl
    ↓
Create/Check Checkpoint
    ├─ No checkpoint → Create new, start from page 1
    ├─ Completed → Return existing data
    └─ In Progress → Resume from current_page + 1
    ↓
For each page:
    ├─ Scrape links
    ├─ Save to JSON (backup)
    ├─ Save job URLs to MongoDB
    └─ Update checkpoint
    ↓
If error or last page:
    ├─ Mark 'completed' (success)
    └─ Mark 'failed' (error)
```

### How to Resume

Simply call the same endpoint again:
```
POST /api/crawl/bdjobs/crawl/with-checkpoint
Body: { "url": "https://bdjobs.com/h/jobs?lang=en" }
```

The system automatically detects the checkpoint and resumes.

### How to Reset

```
POST /api/crawl/bdjobs/checkpoint/reset
Body: { "url": "https://bdjobs.com/h/jobs?lang=en" }
```

---

## Constants

From `src/config/constants.js`:

```javascript
JOB_PORTALS: {
  BDJOBS: 'bdjobs',
  MYJOBS: 'myjobs'
}

PAGE_STATUS: {
  NOT_VISITED: 'not_visited',
  VISITED: 'visited',
  FAILED: 'failed'
}

PAGE_TYPE: {
  CATEGORY: 'category',
  JOB_DETAIL: 'job_detail',
  SALARY_DETAILS: 'salary_details',
  JOB_LISTING: 'job_listing',
  OTHER: 'other',
  UNKNOWN: 'unknown'
}

CRAWL_LIMITS: {
  JOBS_PER_CRAWL: 20,
  PAGES_PER_BATCH: 10,
  REQUEST_DELAY_MS: 300,
  PAGE_TIMEOUT_MS: 30000
}
```

---

## Key Files

| File | Purpose |
|------|---------|
| `src/scrapers/bdjobs-playwright.js` | Main scraper with checkpoint support |
| `src/services/bdjobsService.js` | BDJobs business logic + checkpoint integration |
| `src/services/scraperCheckpointService.js` | Checkpoint CRUD operations |
| `src/models/ScraperCheckpoint.js` | Checkpoint MongoDB schema |

---

## Web UI

Open `http://localhost:3000` to see the web interface with:
- Crawl buttons for different actions
- Statistics display
- Job listings table
