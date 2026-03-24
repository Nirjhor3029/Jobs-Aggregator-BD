const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');

router.get('/', jobController.getAllJobs);
router.get('/stats', jobController.getStats);
router.post('/crawl/myjobs', jobController.crawlMyjobs);
router.delete('/', jobController.deleteAllJobs);

module.exports = router;
