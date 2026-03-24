# API Documentation

## Base URL

```
http://localhost:3000/api
```

---

## Common Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message"
}
```

---

## Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/crawl/bdjobs/crawl/with-checkpoint` | Crawl with checkpoint (NEW - Recommended) |
| POST | `/crawl/bdjobs/crawl/category-pages` | Crawl category pages (Old) |
| POST | `/crawl/bdjobs/crawl/process` | Process not visited pages |
| GET | `/crawl/bdjobs/stats` | Get BDJobs statistics |
| DELETE | `/crawl/bdjobs/` | Clear all BDJobs data |
| POST | `/crawl/bdjobs/reset/category-pages` | Reset category pages status |
| POST | `/crawl/bdjobs/reset/job-details-pages` | Reset job details pages status |
| GET | `/crawl/bdjobs/checkpoint` | Get checkpoint status |
| GET | `/crawl/bdjobs/checkpoints` | List all checkpoints |
| POST | `/crawl/bdjobs/checkpoint/reset` | Reset/delete checkpoint |
| GET | `/jobs` | Get all jobs |
| GET | `/jobs/stats` | Get job statistics |
| DELETE | `/jobs/` | Delete all jobs |
| POST | `/jobs/crawl/myjobs` | Crawl MyJobs |

---

## BDJobs Endpoints

### 1. Crawl with Checkpoint (Recommended)
**NEW ENDPOINT** - Crawls category pages with checkpoint support for crash recovery.

**URL:** `POST /crawl/bdjobs/crawl/with-checkpoint`

**Request Body:**
```json
{
  "url": "https://bdjobs.com/h/jobs?lang=en"
}
```

**Response (Success):**
```json
{
  "success": true,
  "completed": true,
  "totalLinks": 10012,
  "processedPages": 83,
  "newJobDetailsFound": 500,
  "skippedDuplicate": 200,
  "errors": 0,
  "message": "Scraped 10012 links, found 500 new job detail URLs"
}
```

**Response (If Already Completed):**
```json
{
  "success": true,
  "completed": true,
  "totalLinks": 10012,
  "message": "Already completed"
}
```

**Response (If Resuming):**
```json
{
  "success": true,
  "completed": false,
  "totalLinks": 5000,
  "processedPages": 42,
  "newJobDetailsFound": 250,
  "skippedDuplicate": 100,
  "errors": 0,
  "message": "Scraped 5000 links, found 250 new job detail URLs"
}
```

---

### 2. Crawl Category Pages (Old)
**OLD ENDPOINT** - Crawls category pages without checkpoint support.

**URL:** `POST /crawl/bdjobs/crawl/category-pages`

**Request Body:** (None required)

**Response:**
```json
{
  "success": true,
  "processed": 10,
  "newJobDetailsFound": 150,
  "skippedDuplicate": 50,
  "errors": 0,
  "message": "Processed 10 category pages, found 150 new job detail URLs"
}
```

---

### 3. Process Not Visited Pages
Processes pages that haven't been visited yet.

**URL:** `POST /crawl/bdjobs/crawl/process`

**Request Body:** (None required)

**Response:**
```json
{
  "success": true,
  "processed": 5,
  "newLinksFound": 75,
  "errors": 0
}
```

---

### 4. Get BDJobs Statistics
Get statistics about BDJobs crawling status.

**URL:** `GET /crawl/bdjobs/stats`

**Response:**
```json
{
  "total": 5000,
  "notVisited": 4500,
  "visited": 400,
  "failed": 100,
  "categories": 30,
  "jobDetails": 4700
}
```

---

### 5. Clear All BDJobs Data
Delete all BDJobs data from database.

**URL:** `DELETE /crawl/bdjobs/`

**Response:**
```json
{
  "success": true,
  "message": "All bdjobs data cleared"
}
```

---

### 6. Reset Category Pages
Reset all category pages to 'not_visited' status.

**URL:** `POST /crawl/bdjobs/reset/category-pages`

**Request Body:** (None required)

**Response:**
```json
{
  "success": true,
  "message": "Reset 30 category pages to not_visited",
  "resetCount": 30
}
```

---

### 7. Reset Job Details Pages
Reset all job details pages to 'not_visited' status.

**URL:** `POST /crawl/bdjobs/reset/job-details-pages`

**Request Body:** (None required)

**Response:**
```json
{
  "success": true,
  "message": "Reset 4500 job details pages to not_visited",
  "resetCount": 4500
}
```

---

### 8. Get Checkpoint Status
Get status of a specific checkpoint by URL.

**URL:** `GET /crawl/bdjobs/checkpoint?url={url}`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| url | string | No | The source URL to check (if not provided, returns active checkpoint) |

**Response (Found):**
```json
{
  "success": true,
  "checkpoint": {
    "_id": "507f1f77bcf86cd799439011",
    "job_portal": "bdjobs",
    "source_url": "https://bdjobs.com/h/jobs?lang=en",
    "url_hash": "abc123def456",
    "status": "in_progress",
    "current_page": 42,
    "total_pages": 83,
    "total_links_collected": 5000,
    "started_at": "2024-01-15T10:00:00.000Z",
    "updated_at": "2024-01-15T12:30:00.000Z"
  }
}
```

**Response (Not Found):**
```json
{
  "success": true,
  "checkpoint": null,
  "message": "No checkpoint found"
}
```

---

### 9. List All Checkpoints
List all checkpoints, optionally filtered by status.

**URL:** `GET /crawl/bdjobs/checkpoints?status={status}`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| status | string | No | Filter by status: 'in_progress', 'completed', 'failed', 'paused' |

**Response:**
```json
{
  "success": true,
  "checkpoints": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "source_url": "https://bdjobs.com/h/jobs?lang=en",
      "status": "completed",
      "current_page": 83,
      "total_links_collected": 10012,
      "started_at": "2024-01-15T10:00:00.000Z",
      "completed_at": "2024-01-15T14:00:00.000Z"
    },
    {
      "_id": "507f1f77bcf86cd799439022",
      "source_url": "https://bdjobs.com/h/jobs",
      "status": "failed",
      "current_page": 45,
      "error_message": "Timeout error",
      "started_at": "2024-01-14T10:00:00.000Z"
    }
  ],
  "count": 2
}
```

---

### 10. Reset Checkpoint
Delete a checkpoint and its associated JSON files to start fresh.

**URL:** `POST /crawl/bdjobs/checkpoint/reset`

**Request Body:**
```json
{
  "url": "https://bdjobs.com/h/jobs?lang=en"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Checkpoint reset successfully",
  "result": {
    "_id": "507f1f77bcf86cd799439011",
    "source_url": "https://bdjobs.com/h/jobs?lang=en",
    "status": "completed"
  }
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "URL is required"
}
```

---

## Jobs Endpoints

### 1. Get All Jobs
Get all scraped jobs with optional filtering.

**URL:** `GET /jobs`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| limit | number | No | Number of jobs to return (default: 100) |
| source | string | No | Filter by source: 'bdjobs' or 'myjobs' |

**Response:**
```json
[
  {
    "_id": "507f1f77bcf86cd799439011",
    "title": "Software Engineer",
    "company": "Tech Corp",
    "location": "Dhaka",
    "salary": "50000-80000",
    "jobType": "Full-time",
    "postedDate": "2024-01-10",
    "deadline": "2024-01-25",
    "source": "bdjobs",
    "jobUrl": "https://hotjobs.bdjobs.com/jobs/12345",
    "createdAt": "2024-01-15T10:00:00.000Z"
  }
]
```

---

### 2. Get Job Statistics
Get overall job statistics.

**URL:** `GET /jobs/stats`

**Response:**
```json
{
  "totalJobs": 3500,
  "myjobsCount": 500,
  "bdjobsCount": 3000
}
```

---

### 3. Delete All Jobs
Delete all jobs from database.

**URL:** `DELETE /jobs/`

**Response:**
```json
{
  "success": true,
  "deletedCount": 3500
}
```

---

### 4. Crawl MyJobs
Start crawling MyJobs portal.

**URL:** `POST /jobs/crawl/myjobs`

**Request Body:** (None required)

**Response:**
```json
{
  "success": true,
  "message": "MyJobs crawl initiated",
  "jobsFound": 150
}
```

---

## Statistics Endpoints

### 1. Get Global Statistics
Get combined statistics from all sources.

**URL:** `GET /stats`

**Response:**
```json
{
  "totalJobs": 3500,
  "myjobsCount": 500,
  "bdjobsCount": 3000
}
```

---

## Usage Examples

### cURL Examples

```bash
# Crawl with checkpoint (Recommended)
curl -X POST http://localhost:3000/api/crawl/bdjobs/crawl/with-checkpoint \
  -H "Content-Type: application/json" \
  -d '{"url": "https://bdjobs.com/h/jobs?lang=en"}'

# Check checkpoint status
curl "http://localhost:3000/api/crawl/bdjobs/checkpoint?url=https://bdjobs.com/h/jobs?lang=en"

# List all checkpoints
curl "http://localhost:3000/api/crawl/bdjobs/checkpoints"

# Reset checkpoint to start fresh
curl -X POST http://localhost:3000/api/crawl/bdjobs/checkpoint/reset \
  -H "Content-Type: application/json" \
  -d '{"url": "https://bdjobs.com/h/jobs?lang=en"}'

# Get job statistics
curl http://localhost:3000/api/jobs/stats
```

### JavaScript (Fetch) Examples

```javascript
// Crawl with checkpoint
const response = await fetch('/api/crawl/bdjobs/crawl/with-checkpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: 'https://bdjobs.com/h/jobs?lang=en' })
});
const data = await response.json();
console.log(data);

// Check checkpoint
const checkpoint = await fetch('/api/crawl/bdjobs/checkpoint?url=https://bdjobs.com/h/jobs?lang=en');
const status = await checkpoint.json();
console.log(status);
```

---

## Error Codes

| Code | Description |
|------|-------------|
| 400 | Bad Request - Missing required fields |
| 404 | Route not found |
| 500 | Internal Server Error |
| 503 | Service unavailable (e.g., MongoDB connection failed) |

---

## Status Values

### Page Status
| Status | Description |
|--------|-------------|
| `not_visited` | Page hasn't been crawled yet |
| `visited` | Page has been crawled successfully |
| `failed` | Page crawl failed |

### Page Type
| Type | Description |
|------|-------------|
| `category` | Category listing page |
| `job_detail` | Individual job listing |
| `salary_details` | Salary information page |
| `job_listing` | Generic job listing |
| `other` | Other type of page |
| `unknown` | Unknown type |

### Checkpoint Status
| Status | Description |
|--------|-------------|
| `in_progress` | Currently being scraped |
| `completed` | Successfully completed |
| `failed` | Failed due to error |
| `paused` | Paused by user |
