// Single source of truth for the selectable options. The frontend reads these from GET /api/meta.

const ROLES = [
  'Backend Developer',
  'Frontend Developer',
  'Full Stack Developer',
  'Data/AI Engineer',
  'QA/Automation Engineer',
];

const LANGUAGES = [
  'Node.js',
  'JavaScript',
  'TypeScript',
  'React',
  'Angular',
  'Vue.js',
  'Java',
  'Java - Microservices',
  'Java - System Design',
  'Java - DSA',
  'Java - Multithreading',
  'Spring Boot',
  'Python',
  'Django/FastAPI',
  'Go',
  'C#/.NET',
  'PHP',
  'SQL/Databases',
  'AI/ML',
  'Data Engineering',
  'Selenium/Playwright',
];

const EXPERIENCE_LEVELS = [
  {
    value: 'fresher',
    label: 'Fresher',
    guidance:
      'Fresher (0 years). Focus on fundamentals, core concepts, definitions with short practical examples, ' +
      'basic syntax and common beginner mistakes. No system design and no deep internals.',
  },
  {
    value: '1-3',
    label: '1-3 years',
    guidance:
      'Junior to mid (1-3 years). Solid fundamentals plus practical day-to-day usage, common pitfalls, ' +
      'debugging, error handling, basic testing and basic performance awareness.',
  },
  {
    value: '3-5',
    label: '3-5 years',
    guidance:
      'Mid to senior (3-5 years). Internals, design trade-offs, performance tuning, testing strategy, ' +
      'security, real production scenarios and introductory system design.',
  },
  {
    value: '5+',
    label: '5+ years',
    guidance:
      'Senior (5+ years). Architecture, scalability, system design, deep internals, reliability, ' +
      'production incident handling, and justifying technical decisions and trade-offs.',
  },
];

// Extra instructions for focused topics, so questions stay on that topic only.
const TOPIC_GUIDANCE = {
  'Java - Microservices':
    'Ask only about building microservices in Java (Spring Boot / Spring Cloud): service boundaries, REST vs messaging, ' +
    'service discovery, API gateway, config, resilience (circuit breaker, retries, timeouts), distributed transactions ' +
    'and sagas, observability, security between services, deployment and containers.',
  'Java - System Design':
    'Ask only system design questions for Java backend systems: designing services and APIs, scaling, caching, ' +
    'databases and sharding, queues, consistency and availability trade-offs, rate limiting and reliability. ' +
    'For freshers keep it to basic, small-scale design concepts.',
  'Java - DSA':
    'Ask only data structures and algorithms questions solved in Java: arrays, strings, hashing, linked lists, stacks, ' +
    'queues, trees, graphs, sorting, searching, recursion and dynamic programming, plus the Java collections used for them. ' +
    'The candidate answers verbally, so ask them to explain the approach and its time and space complexity, not to write full code.',
  'Java - Multithreading':
    'Ask only about concurrency in Java: threads and the thread lifecycle, synchronized, volatile, locks, ' +
    'the Java memory model, ExecutorService and thread pools, CompletableFuture, concurrent collections, ' +
    'deadlocks, race conditions and virtual threads.',
};

const QUESTION_COUNTS = [5, 10, 20, 30];

module.exports = { ROLES, LANGUAGES, EXPERIENCE_LEVELS, QUESTION_COUNTS, TOPIC_GUIDANCE };
