export const appConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, ""),
  awsRegion: import.meta.env.VITE_AWS_REGION || "us-east-1",
  cognitoUserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || "",
  cognitoClientId: import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID || "",
  environment: import.meta.env.VITE_ENVIRONMENT || "development",
};

export const isCognitoConfigured = Boolean(
  appConfig.cognitoUserPoolId && appConfig.cognitoClientId
);

export const isApiConfigured = Boolean(appConfig.apiBaseUrl);

export const SUBJECT_OPTIONS = [
  "Cloud Computing & DevOps",
  "Distributed Systems",
  "Database Management Systems",
  "Computer Networks",
  "Software Engineering",
  "Machine Learning",
  "Web Technologies",
  "Operating Systems",
];

export const FACULTY_OPTIONS = [
  "Dr. Ananya Sharma",
  "Prof. Rajesh Verma",
  "Dr. Priya Nair",
  "Prof. Vikram Kulkarni",
  "Dr. Meera Iyer",
  "Prof. Arjun Deshmukh",
];
