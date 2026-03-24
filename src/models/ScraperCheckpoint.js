const mongoose = require('mongoose');

const checkpointSchema = new mongoose.Schema({
  job_portal: { 
    type: String, 
    required: true,
    index: true 
  },
  source_url: { 
    type: String, 
    required: true,
    index: true 
  },
  url_hash: {
    type: String,
    required: true,
    unique: true
  },
  status: { 
    type: String, 
    enum: ['in_progress', 'completed', 'failed', 'paused'],
    default: 'in_progress',
    index: true
  },
  current_page: { 
    type: Number, 
    default: 0 
  },
  total_pages: { 
    type: Number,
    default: 0
  },
  total_links_collected: { 
    type: Number, 
    default: 0 
  },
  pages_completed: [{
    page_number: Number,
    links_count: Number,
    links: [String],
    scraped_at: { type: Date, default: Date.now }
  }],
  error_message: { type: String },
  started_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  completed_at: { type: Date }
});

checkpointSchema.pre('save', function(next) {
  this.updated_at = new Date();
  next();
});

checkpointSchema.index({ job_portal: 1, status: 1 });
checkpointSchema.index({ url_hash: 1 }, { unique: true });

checkpointSchema.methods.updateProgress = async function(pageNumber, links, linksCount) {
  this.current_page = pageNumber;
  this.total_links_collected += linksCount;
  this.pages_completed.push({
    page_number: pageNumber,
    links_count: linksCount,
    links: links,
    scraped_at: new Date()
  });
  await this.save();
};

checkpointSchema.methods.markCompleted = async function() {
  this.status = 'completed';
  this.completed_at = new Date();
  await this.save();
};

checkpointSchema.methods.markFailed = async function(errorMessage) {
  this.status = 'failed';
  this.error_message = errorMessage;
  await this.save();
};

checkpointSchema.methods.markPaused = async function() {
  this.status = 'paused';
  await this.save();
};

module.exports = mongoose.model('ScraperCheckpoint', checkpointSchema);
