const ScraperCheckpoint = require('../models/ScraperCheckpoint');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

function generateUrlHash(url) {
  return crypto.createHash('md5').update(url).digest('hex');
}

async function ensureDataDir() {
  const dataDir = path.join(process.cwd(), 'data', 'scraped');
  try {
    await fs.mkdir(dataDir, { recursive: true });
  } catch (e) {
    // Directory exists
  }
  return dataDir;
}

class ScraperCheckpointService {
  async createCheckpoint(jobPortal, sourceUrl, totalPages = 0) {
    const urlHash = generateUrlHash(sourceUrl);
    
    let checkpoint = await ScraperCheckpoint.findOne({ url_hash: urlHash });
    
    if (checkpoint && checkpoint.status === 'completed') {
      return { checkpoint, isNew: false, message: 'Already completed' };
    }
    
    if (checkpoint && checkpoint.status === 'in_progress') {
      return { checkpoint, isNew: false, message: 'Resuming from checkpoint', isResume: true };
    }
    
    checkpoint = await ScraperCheckpoint.create({
      job_portal: jobPortal,
      source_url: sourceUrl,
      url_hash: urlHash,
      status: 'in_progress',
      current_page: 0,
      total_pages: totalPages,
      total_links_collected: 0,
      pages_completed: []
    });
    
    return { checkpoint, isNew: true };
  }
  
  async getCheckpoint(sourceUrl) {
    const urlHash = generateUrlHash(sourceUrl);
    return ScraperCheckpoint.findOne({ url_hash: urlHash });
  }
  
  async getCheckpointByUrl(url) {
    const urlHash = generateUrlHash(url);
    return ScraperCheckpoint.findOne({ url_hash: urlHash });
  }
  
  async getActiveCheckpoint(jobPortal) {
    return ScraperCheckpoint.findOne({ 
      job_portal: jobPortal, 
      status: { $in: ['in_progress', 'paused'] } 
    }).sort({ updated_at: -1 });
  }
  
  async updateProgress(checkpointId, pageNumber, links, linksCount) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return null;
    
    const dataDir = await ensureDataDir();
    const pageFile = path.join(dataDir, `${checkpoint.url_hash}_page_${pageNumber}.json`);
    
    await fs.writeFile(pageFile, JSON.stringify({
      page_number: pageNumber,
      links: links,
      links_count: linksCount,
      scraped_at: new Date().toISOString()
    }, null, 2));
    
    checkpoint.current_page = pageNumber;
    checkpoint.total_links_collected += linksCount;
    checkpoint.pages_completed.push({
      page_number: pageNumber,
      links_count: linksCount,
      links: [],
      scraped_at: new Date()
    });
    await checkpoint.save();
    
    return checkpoint;
  }
  
  async savePageToFile(checkpointId, pageNumber, links) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return;
    
    const dataDir = await ensureDataDir();
    const pageFile = path.join(dataDir, `${checkpoint.url_hash}_page_${pageNumber}.json`);
    
    await fs.writeFile(pageFile, JSON.stringify({
      page_number: pageNumber,
      links: links,
      links_count: links.length,
      scraped_at: new Date().toISOString()
    }, null, 2));
  }
  
  async markCompleted(checkpointId) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return null;
    
    checkpoint.status = 'completed';
    checkpoint.completed_at = new Date();
    await checkpoint.save();
    
    return checkpoint;
  }
  
  async markFailed(checkpointId, errorMessage) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return null;
    
    checkpoint.status = 'failed';
    checkpoint.error_message = errorMessage;
    await checkpoint.save();
    
    return checkpoint;
  }
  
  async markPaused(checkpointId) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return null;
    
    checkpoint.status = 'paused';
    await checkpoint.save();
    
    return checkpoint;
  }
  
  async getAllLinks(checkpointId) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint) return [];
    
    const dataDir = await ensureDataDir();
    const allLinks = [];
    
    for (const page of checkpoint.pages_completed) {
      try {
        const pageFile = path.join(dataDir, `${checkpoint.url_hash}_page_${page.page_number}.json`);
        const data = await fs.readFile(pageFile, 'utf8');
        const pageData = JSON.parse(data);
        allLinks.push(...pageData.links);
      } catch (e) {
        console.log(`Could not read page file for page ${page.page_number}`);
      }
    }
    
    return allLinks;
  }
  
  async loadPageFromFile(urlHash, pageNumber) {
    const dataDir = await ensureDataDir();
    const pageFile = path.join(dataDir, `${urlHash}_page_${pageNumber}.json`);
    
    try {
      const data = await fs.readFile(pageFile, 'utf8');
      return JSON.parse(data);
    } catch (e) {
      return null;
    }
  }
  
  async getLastCompletedPage(checkpointId) {
    const checkpoint = await ScraperCheckpoint.findById(checkpointId);
    if (!checkpoint || !checkpoint.pages_completed.length) return 0;
    
    const sorted = [...checkpoint.pages_completed].sort((a, b) => b.page_number - a.page_number);
    return sorted[0].page_number;
  }
  
  async deleteCheckpoint(sourceUrl) {
    const urlHash = generateUrlHash(sourceUrl);
    const checkpoint = await ScraperCheckpoint.findOneAndDelete({ url_hash: urlHash });
    
    if (checkpoint) {
      const dataDir = await ensureDataDir();
      for (const page of checkpoint.pages_completed) {
        try {
          const pageFile = path.join(dataDir, `${checkpoint.url_hash}_page_${page.page_number}.json`);
          await fs.unlink(pageFile);
        } catch (e) {
          // File might not exist
        }
      }
    }
    
    return checkpoint;
  }
  
  async listCheckpoints(jobPortal, status = null) {
    const query = { job_portal: jobPortal };
    if (status) query.status = status;
    return ScraperCheckpoint.find(query).sort({ updated_at: -1 });
  }
}

module.exports = new ScraperCheckpointService();
