const mongoose = require('mongoose');

const jobDetailsPageSchema = new mongoose.Schema({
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
  status: { 
    type: String, 
    enum: ['not_visited', 'visited', 'failed'],
    default: 'not_visited',
    index: true
  },
  job_id: { type: String },
  scraped_at: { type: Date },
  error_message: { type: String },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

jobDetailsPageSchema.pre('save', function(next) {
  this.updated_at = new Date();
  next();
});

jobDetailsPageSchema.index({ job_portal: 1, status: 1 });

module.exports = mongoose.model('JobDetailsPage', jobDetailsPageSchema);