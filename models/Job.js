const mongoose = require('mongoose');
const crypto = require('crypto');

const jobSchema = new mongoose.Schema({
  title: { type: String, required: true },
  company: { type: String },
  location: { type: String },
  salary: { type: String },
  jobType: { type: String },
  postedDate: { type: String },
  deadline: { type: String },
  description: { type: String },
  requirements: { type: String },
  source: { type: String, required: true },
  jobUrl: { type: String, required: true, unique: true },
  hash: { type: String, unique: true },
  createdAt: { type: Date, default: Date.now }
});

// Create hash for deduplication
jobSchema.pre('save', function(next) {
  if (!this.hash) {
    const data = `${this.title}|${this.company}|${this.location}`;
    this.hash = crypto.createHash('md5').update(data).digest('hex');
  }
  next();
});

module.exports = mongoose.model('Job', jobSchema);
