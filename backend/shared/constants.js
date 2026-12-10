export const ALLOWED_ORIGINS = (process.env.CORS_ALLOWED_ORIGIN || "*").trim();

export const ADMIN_GROUP_NAME = process.env.ADMIN_GROUP_NAME || "Admin";

export const ENTITY_TYPE_FEEDBACK = "FEEDBACK";

export const SUBJECTS = [
  "Cloud Computing & DevOps",
  "Distributed Systems",
  "Database Management Systems",
  "Computer Networks",
  "Software Engineering",
  "Machine Learning",
  "Web Technologies",
  "Operating Systems",
];

export const FACULTY_MEMBERS = [
  "Dr. Ananya Sharma",
  "Prof. Rajesh Verma",
  "Dr. Priya Nair",
  "Prof. Vikram Kulkarni",
  "Dr. Meera Iyer",
  "Prof. Arjun Deshmukh",
];

export const MIN_RATING = 1;
export const MAX_RATING = 5;
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;
