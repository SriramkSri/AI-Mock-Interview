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

const QUESTION_COUNTS = [5, 10, 20, 30];

module.exports = { ROLES, LANGUAGES, EXPERIENCE_LEVELS, QUESTION_COUNTS };
