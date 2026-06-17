/**
 * Logging Middleware
 * Logs all incoming HTTP requests with timestamp, method, URL, and response time.
 */

const logger = (req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();

  // Capture original end to log response details
  const originalEnd = res.end;
  res.end = function (...args) {
    const duration = Date.now() - start;
    console.log(
      `[${timestamp}] ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - ${duration}ms`
    );
    originalEnd.apply(res, args);
  };

  next();
};

module.exports = logger;
