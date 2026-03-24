# Job Aggregator Engine

A simple job aggregator that crawls and scrapes job listings from bdjobs.com.

## Features

- Simple web UI with click-to-crawl functionality
- Crawls job listing pages to find job URLs
- Scrapes individual job pages for structured data
- MongoDB storage with deduplication
- Real-time stats display

## Prerequisites

- Node.js (v14+)
- MongoDB running locally (or update MONGODB_URI in server.js)

## Setup

```bash
# Install dependencies
npm install

# Start MongoDB (if not running)
# Windows: net start MongoDB
# Mac: brew services start mongodb-community
# Linux: sudo systemctl start mongod

# Start the application
npm start

# Or for development with auto-restart
npm run dev
```

## Usage

1. Open http://localhost:3000 in your browser
2. Click "Crawl & Scrape" on the BDJobs card
3. Wait for the crawler to find and scrape job listings
4. View scraped jobs in the table below

## Project Structure

```
job-aggregator/
├── server.js           # Express server
├── models/
│   └── Job.js         # MongoDB job model
├── scrapers/
│   └── bdjobs.js      # BDJobs crawler/scraper
├── public/
│   └── index.html     # Web UI
└── package.json
```

## API Endpoints

- `GET /` - Web UI
- `GET /api/jobs` - Get all jobs
- `GET /api/stats` - Get job statistics
- `POST /api/crawl/bdjobs` - Crawl and scrape BDJobs
- `DELETE /api/jobs` - Delete all jobs

## Adding More Job Sites

To add a new job site:

1. Create a new scraper in `scrapers/` folder
2. Add the route in `server.js`
3. Add a new site card in `public/index.html`
