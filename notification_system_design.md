# Stage 1

## REST API Design for Notification Platform

### Core Actions the Notification Platform Should Support

1. **Fetch all notifications** for a logged-in user
2. **Fetch a single notification** by ID
3. **Mark notification as read** (update read status)
4. **Mark all notifications as read**
5. **Delete a notification**
6. **Get unread notification count**
7. **Real-time notification delivery** (via WebSocket/SSE)

---

### REST API Endpoints

#### 1. GET /api/v1/notifications
Fetch all notifications for the authenticated user.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>",
  "Content-Type": "application/json"
}
```

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| page | integer | Page number (default: 1) |
| limit | integer | Items per page (default: 20) |
| type | string | Filter by type: "Event", "Result", "Placement" |
| isRead | boolean | Filter by read status |

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "b7558bea-7273-4fba-aa6e-af14fbb6b4c5",
        "type": "Result",
        "message": "external",
        "isRead": false,
        "timestamp": "2026-06-16T12:00:16Z",
        "createdAt": "2026-06-16T12:00:16Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 3,
      "totalCount": 20,
      "limit": 20
    },
    "unreadCount": 5
  }
}
```

---

#### 2. GET /api/v1/notifications/:id
Fetch a single notification by ID.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "b7558bea-7273-4fba-aa6e-af14fbb6b4c5",
    "type": "Result",
    "message": "external",
    "isRead": false,
    "timestamp": "2026-06-16T12:00:16Z"
  }
}
```

**Response (404 Not Found):**
```json
{
  "success": false,
  "error": "Notification not found"
}
```

---

#### 3. PATCH /api/v1/notifications/:id/read
Mark a specific notification as read.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>",
  "Content-Type": "application/json"
}
```

**Request Body:**
```json
{
  "isRead": true
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": {
    "id": "b7558bea-7273-4fba-aa6e-af14fbb6b4c5",
    "isRead": true,
    "updatedAt": "2026-06-17T05:00:00Z"
  }
}
```

---

#### 4. PATCH /api/v1/notifications/read-all
Mark all notifications as read for the authenticated user.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "All notifications marked as read",
  "data": {
    "updatedCount": 15
  }
}
```

---

#### 5. DELETE /api/v1/notifications/:id
Delete a notification.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification deleted successfully"
}
```

---

#### 6. GET /api/v1/notifications/unread-count
Get count of unread notifications.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "unreadCount": 5
  }
}
```

---

### Real-Time Notification Mechanism

**Chosen Approach: Server-Sent Events (SSE)**

SSE is chosen over WebSockets because:
- Notifications are server-to-client only (unidirectional) — SSE is purpose-built for this
- Simpler implementation with native browser `EventSource` API
- Works over standard HTTP/1.1 — no protocol upgrade needed
- Automatic reconnection built-in
- Better compatibility with load balancers and proxies

#### SSE Endpoint

```
GET /api/v1/notifications/stream
```

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>",
  "Accept": "text/event-stream",
  "Cache-Control": "no-cache"
}
```

**Response (text/event-stream):**
```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive

event: notification
data: {"id":"uuid","type":"Placement","message":"Google hiring","timestamp":"2026-06-17T06:00:00Z"}

event: notification
data: {"id":"uuid2","type":"Result","message":"end-sem","timestamp":"2026-06-17T06:01:00Z"}

: heartbeat
```

**Client-side Usage (JavaScript):**
```javascript
const evtSource = new EventSource('/api/v1/notifications/stream', {
  withCredentials: true
});
evtSource.addEventListener('notification', (event) => {
  const notification = JSON.parse(event.data);
  displayNotification(notification);
});
```

---

### JSON Schema for Notification Object

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Notification",
  "type": "object",
  "required": ["id", "type", "message", "timestamp"],
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid",
      "description": "Unique notification identifier"
    },
    "type": {
      "type": "string",
      "enum": ["Event", "Result", "Placement"],
      "description": "Category of the notification"
    },
    "message": {
      "type": "string",
      "description": "Human-readable notification content"
    },
    "isRead": {
      "type": "boolean",
      "default": false,
      "description": "Whether the user has read this notification"
    },
    "studentId": {
      "type": "string",
      "description": "ID of the student this notification belongs to"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "When the notification event occurred"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

---

# Stage 2

## Persistent Storage for the Notification Platform

### Recommended Database: PostgreSQL (Relational)

**Rationale:**
- Notifications are structured with fixed schema (`id`, `type`, `message`, `isRead`, `timestamp`, `studentId`) — SQL fits perfectly
- Strong ACID guarantees ensure no notification is lost or double-counted
- Rich querying: filter by type, sort by timestamp, paginate — all native SQL strengths
- Mature ecosystem, great support for JSON columns if schema evolves
- Scales vertically well; can be clustered (read replicas) horizontally

**Why not NoSQL (e.g., MongoDB)?**
- The data is highly relational (student → notifications)
- Aggregations (unread count per student) are more efficient in SQL
- Consistency requirements favor RDBMS

---

### DB Schema

```sql
-- Students table
CREATE TABLE students (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  email       VARCHAR(255) UNIQUE NOT NULL,
  roll_no     VARCHAR(50)  UNIQUE NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Notification type enum
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');

-- Notifications table
CREATE TABLE notifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  notification_type notification_type NOT NULL,
  message           TEXT NOT NULL,
  is_read           BOOLEAN DEFAULT FALSE,
  timestamp         TIMESTAMP NOT NULL,
  created_at        TIMESTAMP DEFAULT NOW(),
  updated_at        TIMESTAMP DEFAULT NOW()
);

-- Index for fast unread queries per student (Stage 3 optimization)
CREATE INDEX idx_notifications_student_unread
  ON notifications (student_id, is_read, timestamp DESC);

-- Index for type-based filtering
CREATE INDEX idx_notifications_type
  ON notifications (notification_type, timestamp DESC);
```

---

### Problems at Scale (50,000 students, 5,000,000 notifications)

| Problem | Description | Solution |
|---------|-------------|----------|
| **Query slowness** | Full table scans on unfiltered columns | Add composite indexes |
| **Storage growth** | 5M+ rows consume significant disk | Archival/partitioning |
| **Write contention** | High-frequency inserts block reads | Connection pooling (PgBouncer) |
| **Read hotspots** | Popular students' notifications fetched repeatedly | Redis caching layer |
| **Unread count latency** | COUNT queries on large tables are slow | Maintain denormalized counter |

**Solutions in detail:**
1. **Table Partitioning** — Partition `notifications` by `timestamp` (monthly partitions). Old data is pruned without affecting active queries.
2. **Read Replicas** — Route all `SELECT` queries to replicas; writes go to primary.
3. **Redis Cache** — Cache unread counts and recent notifications per student with TTL.
4. **Archival** — Move notifications older than 6 months to cold storage (S3 + Athena).

---

### SQL Queries Based on Stage 1 APIs

#### 1. Fetch all notifications for a student (paginated)
```sql
SELECT id, notification_type, message, is_read, timestamp
FROM notifications
WHERE student_id = $1
ORDER BY timestamp DESC
LIMIT $2 OFFSET $3;
```

#### 2. Fetch single notification
```sql
SELECT * FROM notifications
WHERE id = $1 AND student_id = $2;
```

#### 3. Mark notification as read
```sql
UPDATE notifications
SET is_read = TRUE, updated_at = NOW()
WHERE id = $1 AND student_id = $2;
```

#### 4. Mark all as read
```sql
UPDATE notifications
SET is_read = TRUE, updated_at = NOW()
WHERE student_id = $1 AND is_read = FALSE;
```

#### 5. Delete notification
```sql
DELETE FROM notifications
WHERE id = $1 AND student_id = $2;
```

#### 6. Get unread count
```sql
SELECT COUNT(*) AS unread_count
FROM notifications
WHERE student_id = $1 AND is_read = FALSE;
```

---

# Stage 3

## Query Analysis and Optimization

### Original Query
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```

### Is This Query Accurate?

**Mostly yes** — it correctly retrieves unread notifications for a specific student sorted by creation time. However, there are concerns:

1. `SELECT *` fetches all columns including large TEXT fields unnecessarily — should select only needed columns.
2. Sorting `ASC` (oldest first) may not be ideal for UX; typically users want newest first (`DESC`).
3. No `LIMIT` clause — returns all unread notifications without pagination, which can be thousands of rows.

---

### Why Is It Slow?

At 50,000 students and 5,000,000 notifications:

1. **No index on `(studentID, isRead)`** — PostgreSQL performs a full sequential scan of the entire 5M-row table.
2. **`SELECT *` causes heap fetches** — All columns are loaded even if the client needs only 3-4 fields.
3. **No `LIMIT`** — If a student has 500 unread notifications, all are fetched into memory.
4. **`ORDER BY createdAt`** — Without an index including `createdAt`, a sort of potentially thousands of rows happens in memory.

**Estimated cost without index:** O(n) scan = 5,000,000 row reads → very slow.

---

### What Would You Change?

#### 1. Add a Composite Index
```sql
-- Index covering studentID, isRead, and createdAt for the sort
CREATE INDEX idx_notifications_student_read_date
  ON notifications (student_id, is_read, created_at DESC);
```

With this index, PostgreSQL can directly seek to `studentID = 1042` AND `isRead = false` and read results in sort order — no full table scan, no in-memory sort.

**Estimated cost after index:** O(k) where k = number of unread notifications for that student (e.g., 50 rows) — orders of magnitude faster.

#### 2. Select Only Needed Columns
```sql
SELECT id, notification_type, message, created_at
FROM notifications
WHERE student_id = 1042 AND is_read = false
ORDER BY created_at DESC
LIMIT 20;
```

#### 3. Add Pagination
Always add `LIMIT` and `OFFSET` (or cursor-based pagination) to avoid returning thousands of rows.

---

### Should We Index Every Column?

**No — this is bad advice.** Here's why:

| Concern | Explanation |
|---------|-------------|
| **Write overhead** | Every `INSERT`, `UPDATE`, `DELETE` must update ALL indexes. With 5M rows and high write frequency, this becomes very slow. |
| **Storage** | Each index can be as large as the table itself. Indexing every column multiplies storage. |
| **Query planner confusion** | Too many indexes can cause the planner to make suboptimal choices. |
| **Diminishing returns** | Only columns used in `WHERE`, `ORDER BY`, or `JOIN` benefit from indexes. |

**Best practice:** Index only columns used in frequent query filters (`student_id`, `is_read`, `notification_type`, `timestamp`).

---

### Query: Find All Students Who Got a Placement Notification in the Last 7 Days

```sql
SELECT DISTINCT s.id, s.name, s.email, s.roll_no
FROM students s
JOIN notifications n ON s.id = n.student_id
WHERE n.notification_type = 'Placement'
  AND n.timestamp >= NOW() - INTERVAL '7 days';
```

**Supporting Index:**
```sql
CREATE INDEX idx_notifications_type_timestamp
  ON notifications (notification_type, timestamp DESC);
```

This index allows PostgreSQL to quickly find all `Placement` notifications within the date range without scanning the full table.

---

# Stage 4

## Caching Strategy for Notification Fetching

### Problem
Fetching notifications on every page load causes repeated DB hits for the same data, overwhelming the DB at scale (50,000 students × N page loads/day).

---

### Suggested Solution: Redis Cache with Cache-Aside Pattern

**Architecture:**
```
Client → API Server → Redis Cache
                          ↓ (cache miss)
                       PostgreSQL DB
```

**Flow:**
1. Client requests notifications
2. API checks Redis: `notifications:{studentId}:page:{page}`
3. **Cache hit** → Return cached data instantly (< 1ms)
4. **Cache miss** → Query PostgreSQL → Store in Redis with TTL → Return data

**Cache Key Design:**
```
notifications:{studentId}:page:{n}:limit:{l}:type:{type}:isRead:{bool}
unread_count:{studentId}
```

**TTL Strategy:**
- Notification list: 60 seconds TTL (acceptable slight staleness)
- Unread count: 30 seconds TTL
- On `PATCH /read` or new notification via SSE: Invalidate relevant keys

---

### Tradeoffs of Each Strategy

| Strategy | Pros | Cons |
|----------|------|------|
| **Redis Cache-Aside** | Fast reads, reduces DB load by 90%+, fine-grained control | Cache invalidation complexity, stale data risk, extra infrastructure |
| **CDN Caching** | Scales to millions of requests, global distribution | Only works for public/static content; notifications are user-specific |
| **In-Memory (Node.js)** | Zero latency, no network hop | Not shared across instances, lost on restart |
| **Read Replicas (DB)** | No stale data risk, always fresh | Still hits DB, doesn't reduce query load proportionally |
| **DB Materialized Views** | Pre-computed aggregates, fast reads | Must be refreshed periodically, complex to maintain |

**Recommended:** Redis Cache-Aside for notification lists + DB Read Replica for writes/counts.

---

### Implementation Sketch

```javascript
async function getNotifications(studentId, page = 1, limit = 20) {
  const cacheKey = `notifications:${studentId}:page:${page}:limit:${limit}`;
  
  // Try cache first
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);
  
  // Cache miss — query DB
  const notifications = await db.query(
    `SELECT id, notification_type, message, is_read, timestamp
     FROM notifications
     WHERE student_id = $1
     ORDER BY timestamp DESC
     LIMIT $2 OFFSET $3`,
    [studentId, limit, (page - 1) * limit]
  );
  
  // Store in cache with 60s TTL
  await redis.setex(cacheKey, 60, JSON.stringify(notifications.rows));
  
  return notifications.rows;
}
```

---

# Stage 5

## Redesigning the notify_all Function for Reliability

### Original Pseudocode
```
function notify_all(student_ids: array, message: string):
  for student_id in student_ids:
    send_email(student_id, message)   # calls Email API
    save_to_db(student_id, message)   # DB insert
    push_to_app(student_id, message)  # SSE/WebSocket push
```

### Shortcomings

1. **Synchronous loop** — Processing 50,000 students sequentially is extremely slow. One student taking 200ms = 10,000 seconds total.
2. **No error handling** — If `send_email` fails for student 200, the loop crashes. Remaining 49,800 students never get notified.
3. **Tight coupling** — Email failure blocks DB save and push notification.
4. **No retry logic** — Transient email API failures cause permanent notification loss.
5. **No rate limiting** — Email APIs have rate limits; hammering them causes throttling/bans.
6. **Atomicity issue** — `save_to_db` and `send_email` aren't atomic. Email sent but DB save fails = inconsistency.
7. **Single point of failure** — One slow external API (email) blocks everything.

### What Happened in the Logs
`send_email` failed at student 200 — likely a rate limit hit or transient API error. Because operations are sequential and tightly coupled, students 201–50,000 received **neither email nor in-app notification**.

---

### Should DB Save and Email Happen Together?

**No — they should be decoupled.**

- DB save should happen **first and immediately** (source of truth)
- Email is an external, unreliable side effect — it should be **async and retryable**
- In-app push (SSE) should be triggered **after DB save** to ensure consistency

---

### Redesigned Solution: Message Queue + Worker Pattern

```
notify_all()
    │
    ▼
Save batch to DB (bulk insert, atomic)
    │
    ▼
Enqueue jobs to Message Queue (Redis/RabbitMQ/SQS)
    │
    ├──────────────────────────────────┐
    ▼                                  ▼
Email Worker (N parallel workers)   Push Worker (SSE/WebSocket)
  - Retries on failure               - Real-time delivery
  - Dead letter queue                - Non-blocking
  - Rate limiting
```

### Revised Pseudocode

```python
function notify_all(student_ids: array, message: string):
  # Step 1: Bulk save to DB atomically
  notifications = []
  for student_id in student_ids:
    notifications.append({
      student_id: student_id,
      message: message,
      type: "Placement",
      is_read: false,
      timestamp: now()
    })
  db.bulk_insert("notifications", notifications)  # single transaction

  # Step 2: Enqueue async jobs (non-blocking, fire and forget)
  for student_id in student_ids:
    email_queue.enqueue({
      job: "send_email",
      student_id: student_id,
      message: message,
      retry_count: 0,
      max_retries: 3
    })
    push_queue.enqueue({
      job: "push_to_app",
      student_id: student_id,
      message: message
    })

# Email Worker (runs on separate process/pod)
function email_worker():
  while true:
    job = email_queue.dequeue()
    try:
      send_email(job.student_id, job.message)
    catch RateLimitError:
      sleep(1000ms)
      email_queue.requeue(job)  # put back
    catch TransientError:
      if job.retry_count < job.max_retries:
        job.retry_count++
        email_queue.requeue_with_backoff(job, delay=2^retry * 1000ms)
      else:
        dead_letter_queue.enqueue(job)  # alert ops team
        log.error("Failed to send email after max retries", job)
```

### Key Improvements
| Issue | Fix |
|-------|-----|
| Sequential → slow | Parallel workers (N workers drain queue concurrently) |
| No error handling | Try/catch + retry with exponential backoff |
| Tight coupling | DB save decoupled from email delivery |
| No retry | Dead letter queue + retry logic |
| Rate limiting | Workers respect delays on RateLimitError |
| Partial failure | Remaining students unaffected by one worker failure |

---

# Stage 6

## Priority Inbox: Top N Most Important Notifications

### Approach: Weighted Priority Score with Heap

**Priority Determination:**
- Weight by type: `Placement = 3`, `Result = 2`, `Event = 1`
- Weight by recency: More recent = higher score
- Combined score: `score = type_weight * recency_factor`

**Recency factor:** Exponential decay based on hours since notification:
```
recency_factor = e^(-λ * hours_elapsed)
where λ = 0.05 (slower decay = longer relevance window)
```

**Maintaining Top N Efficiently with New Notifications:**
- Use a **Min-Heap of size N**
- For each new notification: if score > heap minimum → replace minimum and re-heapify
- Time complexity: O(log N) per new notification vs O(n log n) full re-sort
- Space complexity: O(N)

### Implementation

See `priority_inbox.js` for the full implementation.

**Output screenshots** are included in the `screenshots/` directory.
