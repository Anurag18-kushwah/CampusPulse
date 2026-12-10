# CampusPulse Testing & Verification Guide

## 1. Automated Test Suite Coverage

| Layer | Framework | Location | What It Verifies |
|---|---|---|---|
| **Backend Unit Tests** | Vitest + AWS SDK Mock | `tests/unit/backend/*.test.js` | Zod validation, rating bounds (1–5), HTML/control char sanitization, SHA-256 `studentId` anonymization, 401/403 RBAC enforcement, GSI selection (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`), pagination `nextToken`, 404 conditional updates/deletes, analytics math |
| **Backend Integration** | Vitest In-Memory DynamoDB Harness | `tests/integration/feedbackLifecycle.integration.test.js` | Full multi-Lambda lifecycle: `CreateFeedback` -> unauthorized block -> paginated `GetFeedback` -> `UpdateFeedback` -> `GetAnalytics` -> `DeleteFeedback` -> 404 check |
| **Frontend Unit Tests** | Vitest + React Testing Library | `frontend/src/__tests__/App.test.jsx` | LandingPage links, StudentFeedbackPage client-side validation errors, successful API submission confirmation card, AdminLoginPage Cognito config state |
| **Static Analysis & Build** | ESLint + Vite + SAM CLI | `backend/`, `frontend/`, `infrastructure/` | Zero ESLint errors, Vite production bundle (`dist/`), `sam validate` & `sam build` |

---

## 2. Running All Local Checks

```powershell
# Backend lint + 21 unit & integration tests
cd backend
npm run lint
npm test

# Frontend lint + 4 component tests + production build
cd ../frontend
npm run lint
npm test
npm run build

# SAM template validation & build
cd ..
sam validate -t infrastructure/template.yaml
sam build -t infrastructure/template.yaml
```

---

## 3. Live AWS API Smoke Testing

After deploying `campuspulse-dev` or `campuspulse-prod`:
```powershell
./scripts/verify-api.ps1 -ApiBaseUrl "https://<api-id>.execute-api.us-east-1.amazonaws.com/dev"
```
This verifies:
- Public `POST /feedback` succeeds with HTTP `201` and returns a generated `feedbackId`.
- Unauthenticated `GET /feedback` and `GET /analytics` return HTTP `401`.
