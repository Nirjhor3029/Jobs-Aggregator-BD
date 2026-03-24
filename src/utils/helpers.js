const { CATEGORY_PATTERNS, BDJOBS_URLS } = require('../config/constants');

const isCategoryPage = (text) => {
  if (!text) return false;
  const textUpper = text.toUpperCase();
  return CATEGORY_PATTERNS.some(pattern => textUpper.includes(pattern.toUpperCase()));
};

const isJobDetailPage = (url) => {
  if (!url) return false;
  return url.includes(BDJOBS_URLS.HOT_JOBS);
};

const isJobDetailsPage = (url) => {
  if (!url) return false;
  return url.includes('/h/details/') || url.match(/\/h\/details\/\d+/);
};

const categorizeLink = (link) => {
  const isCategory = isCategoryPage(link.text);
  const isJobDetail = isJobDetailPage(link.href);
  
  let category = 'other';
  if (isCategory) category = 'category';
  else if (isJobDetail) category = 'job_detail';

  return {
    ...link,
    isCategory,
    isJobDetail,
    category
  };
};

const determinePageType = (url, content = '') => {
  if (isJobDetailPage(url)) return 'job_detail';
  if (isCategoryPage(content)) return 'category';
  if (url.includes('/salary/')) return 'salary_details';
  if (url.includes('/jobs')) return 'job_listing';
  return 'other';
};

module.exports = {
  isCategoryPage,
  isJobDetailPage,
  isJobDetailsPage,
  categorizeLink,
  determinePageType
};
