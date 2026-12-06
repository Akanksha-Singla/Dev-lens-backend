export interface OnboardingTemplate {
  title: string;
  question: string;
  category: string;
}

export const DEFAULT_ONBOARDING_TEMPLATES: OnboardingTemplate[] = [
  {
    title: "Authentication",
    question: "How is user authentication implemented in this codebase?",
    category: "auth",
  },
  {
    title: "API routes",
    question: "Where are HTTP API routes defined and how are they organized?",
    category: "routes",
  },
  {
    title: "Database",
    question: "How does this project connect to and query the database?",
    category: "data",
  },
  {
    title: "Configuration",
    question: "Where is environment and application configuration loaded?",
    category: "config",
  },
  {
    title: "Background jobs",
    question: "Are there workers, queues, or scheduled jobs? Where are they defined?",
    category: "jobs",
  },
  {
    title: "Architecture",
    question: "What are the main services or layers and how do they interact?",
    category: "architecture",
  },
];