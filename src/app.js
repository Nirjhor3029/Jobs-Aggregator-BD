const express = require('express');
const path = require('path');
const jobRoutes = require('./routes/jobs');
const bdjobsRoutes = require('./routes/bdjobs');

const app = express();

app.use(express.json());
app.use(express.static('public'));

app.use('/api/jobs', jobRoutes);
app.use('/api/stats', (req, res, next) => {
  const jobController = require('./controllers/jobController');
  jobController.getStats(req, res).catch(next);
});
app.use('/api/links/bdjobs', (req, res, next) => {
  const bdjobsController = require('./controllers/bdjobsController');
  bdjobsController.getLinks(req, res).catch(next);
});
app.use('/api/crawl/bdjobs', bdjobsRoutes);
app.use('/api/bdjobs', (req, res, next) => {
  const bdjobsController = require('./controllers/bdjobsController');
  if (req.method === 'DELETE') {
    bdjobsController.clearData(req, res).catch(next);
  } else {
    next();
  }
});
app.use('/api/stats/bdjobs', (req, res, next) => {
  const bdjobsController = require('./controllers/bdjobsController');
  bdjobsController.getStats(req, res).catch(next);
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  const logger = require('./utils/logger');
  logger.error('Unhandled error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

module.exports = app;
