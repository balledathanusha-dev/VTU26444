/**
 * Stage 6 - Priority Inbox: Top N Most Important Notifications
 *
 * Priority is determined by:
 *   1. Type weight: Placement (3) > Result (2) > Event (1)
 *   2. Recency: exponential decay — newer notifications score higher
 *
 * Combined score = type_weight * exp(-λ * hours_elapsed)
 *
 * Efficient maintenance of Top N via a Min-Heap of size N.
 * - New notification: O(log N) insertion/replacement
 * - Full sort for initial batch: O(n log n)
 */

const https = require("https");
const http = require("http");

// ─── Configuration ───────────────────────────────────────────────────────────
const TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJNYXBDbGFpbXMiOnsiYXVkIjoiaHR0cDovLzIwLjI0NC41Ni4xNDQvZXZhbHVhdGlvbi1zZXJ2aWNlIiwiZW1haWwiOiJiYWxsZWRhdGhhbnVzaGFAZ21haWwuY29tIiwiZXhwIjoxNzgxNjc1MDk2LCJpYXQiOjE3ODE2NzQxOTYsImlzcyI6IkFmZm9yZCBNZWRpY2FsIFRlY2hub2xvZ2llcyBQcml2YXRlIExpbWl0ZWQiLCJqdGkiOiI0MTA3YTRhNi04Y2JiLTQ5ZTgtYjA0Zi1hMTkxYzkwYjdmNTIiLCJsb2NhbGUiOiJlbi1JTiIsIm5hbWUiOiJiYWxsZWRhIHRoYW51c2hhIiwic3ViIjoiZDM2M2M1MjctM2U1OC00NWQ2LWJhMDItMThhZmEyMTBhNGViIn0sImVtYWlsIjoiYmFsbGVkYXRoYW51c2hhQGdtYWlsLmNvbSIsIm5hbWUiOiJiYWxsZWRhIHRoYW51c2hhIiwicm9sbE5vIjoidnR1MjY0NDQiLCJhY2Nlc3NDb2RlIjoianVGcGh2IiwiY2xpZW50SUQiOiJkMzYzYzUyNy0zZTU4LTQ1ZDYtYmEwMi0xOGFmYTIxMGE0ZWIiLCJjbGllbnRTZWNyZXQiOiJ4WWpneW5GUkFGSllEd1JtIn0.ngjmLS4MNCBuAGRqVj-6e5lqVes1tDFJWgVr8XTVrLo";

const NOTIFICATION_API = "http://4.224.186.213/evaluation-service/notifications";

const TYPE_WEIGHTS = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

// Decay constant — controls how fast recency factor drops
// λ = 0.05 means after 20 hours, recency ≈ 0.37
const LAMBDA = 0.05;

// ─── Score Calculation ────────────────────────────────────────────────────────
function computeScore(notification) {
  const typeWeight = TYPE_WEIGHTS[notification.Type] || 1;
  const notifTime = new Date(notification.Timestamp).getTime();
  const now = Date.now();
  const hoursElapsed = (now - notifTime) / (1000 * 60 * 60);
  const recencyFactor = Math.exp(-LAMBDA * hoursElapsed);
  return typeWeight * recencyFactor;
}

// ─── Min-Heap Implementation ──────────────────────────────────────────────────
class MinHeap {
  constructor() {
    this.heap = [];
  }

  size() {
    return this.heap.length;
  }

  peek() {
    return this.heap[0];
  }

  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    const min = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return min;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[parent].score <= this.heap[i].score) break;
      [this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < n && this.heap[left].score < this.heap[smallest].score)
        smallest = left;
      if (right < n && this.heap[right].score < this.heap[smallest].score)
        smallest = right;
      if (smallest === i) break;
      [this.heap[smallest], this.heap[i]] = [this.heap[i], this.heap[smallest]];
      i = smallest;
    }
  }
}

// ─── Priority Inbox ───────────────────────────────────────────────────────────
/**
 * Returns top N notifications by priority score.
 * @param {Array} notifications - Raw notification objects from API
 * @param {number} n - Number of top notifications to return (default 10)
 * @returns {Array} Top N notifications sorted by priority (highest first)
 */
function getTopN(notifications, n = 10) {
  const heap = new MinHeap();

  for (const notif of notifications) {
    const score = computeScore(notif);
    const item = { score, notification: notif };

    if (heap.size() < n) {
      heap.push(item);
    } else if (score > heap.peek().score) {
      // Replace the lowest-priority item with this higher one
      heap.pop();
      heap.push(item);
    }
  }

  // Extract all items from heap and sort descending (highest priority first)
  const result = [];
  while (heap.size() > 0) {
    result.push(heap.pop());
  }
  return result.reverse().map((item) => ({
    ...item.notification,
    priorityScore: item.score.toFixed(4),
  }));
}

/**
 * Add a new notification to an existing top-N heap efficiently.
 * O(log N) per new notification.
 * @param {MinHeap} heap - Existing min-heap of size N
 * @param {object} newNotif - New notification from real-time source
 * @param {number} n - Max heap size
 */
function addNewNotification(heap, newNotif, n) {
  const score = computeScore(newNotif);
  const item = { score, notification: newNotif };

  if (heap.size() < n) {
    heap.push(item);
  } else if (score > heap.peek().score) {
    heap.pop();
    heap.push(item);
  }
}

// ─── Fetch Notifications from API ────────────────────────────────────────────
function fetchNotifications() {
  return new Promise((resolve, reject) => {
    const options = {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
    };

    http.get(NOTIFICATION_API, options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed.notifications || []);
        } catch (e) {
          reject(new Error("Failed to parse response: " + e.message));
        }
      });
    }).on("error", reject);
  });
}

// ─── Display Helpers ──────────────────────────────────────────────────────────
function printTable(notifications) {
  const typeEmojis = { Placement: "💼", Result: "📊", Event: "🎉" };

  console.log("\n" + "═".repeat(100));
  console.log("  🔔  PRIORITY INBOX — TOP 10 NOTIFICATIONS");
  console.log("═".repeat(100));
  console.log(
    `  ${"#".padEnd(3)} ${"Type".padEnd(12)} ${"Message".padEnd(35)} ${"Timestamp".padEnd(22)} ${"Score".padEnd(10)}`
  );
  console.log("─".repeat(100));

  notifications.forEach((n, i) => {
    const emoji = typeEmojis[n.Type] || "📌";
    const rank = `${i + 1}`.padEnd(3);
    const type = `${emoji} ${n.Type}`.padEnd(12);
    const msg = n.Message.padEnd(35);
    const ts = n.Timestamp.padEnd(22);
    const score = n.priorityScore.padEnd(10);
    console.log(`  ${rank} ${type} ${msg} ${ts} ${score}`);
  });

  console.log("═".repeat(100));
  console.log(
    `\n  Scoring Formula: score = type_weight × e^(−${LAMBDA} × hours_elapsed)`
  );
  console.log(
    "  Type weights   : Placement=3 | Result=2 | Event=1"
  );
  console.log(
    "  Recency        : Higher score for more recent notifications\n"
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log("\n  Fetching notifications from Affordmed API...");

  let notifications;
  try {
    notifications = await fetchNotifications();
    console.log(`  ✅ Fetched ${notifications.length} notifications.\n`);
  } catch (err) {
    console.error("  ❌ Failed to fetch notifications:", err.message);
    process.exit(1);
  }

  // Get top 10 by priority
  const top10 = getTopN(notifications, 10);
  printTable(top10);

  // Demonstrate O(log N) insertion of a new notification
  console.log("  ─── Simulating a new real-time Placement notification ───");
  const heap = new MinHeap();
  for (const notif of notifications) {
    const score = computeScore(notif);
    if (heap.size() < 10) {
      heap.push({ score, notification: notif });
    } else if (score > heap.peek().score) {
      heap.pop();
      heap.push({ score, notification: notif });
    }
  }

  const newNotif = {
    ID: "new-live-001",
    Type: "Placement",
    Message: "Google hiring — urgent",
    Timestamp: new Date().toISOString(),
  };

  addNewNotification(heap, newNotif, 10);
  console.log(
    `  ✅ New notification "${newNotif.Message}" added to heap in O(log 10) time.\n`
  );

  // Show updated top 10
  const updatedResults = [];
  while (heap.size() > 0) updatedResults.push(heap.pop());
  const updatedTop10 = updatedResults
    .reverse()
    .map((item) => ({
      ...item.notification,
      priorityScore: item.score.toFixed(4),
    }));

  console.log("  Updated Top 10 after new notification:\n");
  printTable(updatedTop10);
}

main();
