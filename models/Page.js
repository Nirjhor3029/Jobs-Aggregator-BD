const mongoose = require('mongoose');

const pageSchema = new mongoose.Schema({
  job_portal: { 
    type: String, 
    required: true,
    index: true 
  },
  page_url: { 
    type: String, 
    required: true, 
    unique: true 
  },
  page_title: { 
    type: String 
  },
  status: { 
    type: String, 
    enum: ['not_visited', 'visited', 'failed'],
    default: 'not_visited',
    index: true
  },
  page_type: {
    type: String,
    enum: ['category', 'job_detail', 'salary_details', 'job_listing', 'other', 'unknown'],
    default: 'unknown'
  },
  visited_at: { type: Date },
  error_message: { type: String },
  links_found: [{ type: String }],
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

pageSchema.pre('save', function(next) {
  this.updated_at = new Date();
  next();
});

pageSchema.index({ job_portal: 1, status: 1 });
pageSchema.index({ job_portal: 1, page_type: 1 });

module.exports = mongoose.model('Page', pageSchema);