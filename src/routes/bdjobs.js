const express = require('express');
const router = express.Router();
const bdjobsController = require('../controllers/bdjobsController');

router.get('/links', bdjobsController.getLinks);
router.post('/categorize', bdjobsController.crawlAndCategorize);
router.post('/crawl/process', bdjobsController.processPages);
router.get('/stats', bdjobsController.getStats);
router.delete('/', bdjobsController.clearData);

module.exports = router;
