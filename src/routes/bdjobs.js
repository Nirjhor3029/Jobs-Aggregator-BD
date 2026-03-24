const express = require('express');
const router = express.Router();
const bdjobsController = require('../controllers/bdjobsController');

router.get('/links', bdjobsController.getLinks);
router.post('/categorize', bdjobsController.crawlAndCategorize);
router.post('/crawl/process', bdjobsController.processPages);
router.post('/crawl/category-pages', bdjobsController.crawlCategoryPages);
router.post('/crawl/with-checkpoint', bdjobsController.crawlWithCheckpoint);
router.get('/stats', bdjobsController.getStats);
router.delete('/', bdjobsController.clearData);
router.post('/reset/category-pages', bdjobsController.resetCategoryPages);
router.post('/reset/job-details-pages', bdjobsController.resetJobDetailsPages);
router.get('/checkpoint', bdjobsController.getCheckpointStatus);
router.get('/checkpoints', bdjobsController.listCheckpoints);
router.post('/checkpoint/reset', bdjobsController.resetCheckpoint);

module.exports = router;
