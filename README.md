# Notification System — Affordmed Full Stack Assessment

**Candidate:** BALLEDA THANUSHA  
**Roll No:** VTU26444  
**Email:** balledathanusha@gmail.com

---

## Repository Structure

```
VTU26444/
├── middleware/
│   └── logger.js                   # Express.js logging middleware
├── screenshots/
│   ├── priority_inbox_top10.png    # Stage 6 output — Top 10 notifications
│   └── priority_inbox_top10_v2.png # Stage 6 output — Updated after new notification
├── priority_inbox.js               # Stage 6 — Priority Inbox implementation
├── notification_system_design.md   # Stages 1–6 design document
└── README.md
```

---

## Logging Middleware

The `middleware/logger.js` file implements an Express.js request logger that records:
- ISO timestamp
- HTTP method
- Request URL
- Response status code
- Response time in milliseconds

**Usage:**
```javascript
const logger = require('./middleware/logger');
const express = require('express');
const app = express();

app.use(logger);
```

**Sample output:**
```
[2026-06-17T05:00:00.000Z] GET /api/v1/notifications - Status: 200 - 12ms
```

---

## Stage 6 — Priority Inbox

The `priority_inbox.js` fetches live notifications from the Affordmed API and ranks them using:

**Priority Score = type_weight × e^(−λ × hours_elapsed)**

| Type | Weight |
|------|--------|
| Placement | 3 |
| Result | 2 |
| Event | 1 |

**Algorithm: Min-Heap of size N**
- Maintaining top N: O(log N) per new notification
- Space: O(N)

**Run:**
```bash
node priority_inbox.js
```

---

## Design Document

See [notification_system_design.md](./notification_system_design.md) for full coverage of:
- Stage 1: REST API Design + Real-time (SSE)
- Stage 2: PostgreSQL schema + scaling strategies
- Stage 3: Query optimization + index analysis
- Stage 4: Redis caching strategies
- Stage 5: Async queue-based notify_all redesign
- Stage 6: Priority Inbox with Min-Heap
