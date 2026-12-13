# CampusPulse — Pre-Demo Verification Checklist

Complete these quick checks **15 minutes before entering the evaluation room**:

- [ ] **1. Internet & Browser Ready:** Verify stable Wi-Fi/hotspot and open Chrome/Edge with normal zoom (`100%` or `110%` for projector readability).
- [ ] **2. PowerPoint File Ready:** Open `presentation/CampusPulse_Final_Evaluation.pptx` and confirm all 20 slides + architecture & CI/CD diagrams render cleanly; keep `presentation/Presenter_Script.md` open on your phone/second window if needed.
- [ ] **3. Live Frontend Check:** Open `https://main.daho2asq5lw8c.amplifyapp.com` and verify the Landing page and `/feedback` load cleanly (`HTTP 200`).
- [ ] **4. Cognito Admin Credentials Ready:** Confirm you remember your Cognito Admin email & password for `us-east-1_ICVNRZevu` (keep it private in your password manager—never paste into files or terminals).
- [ ] **5. Terminal Pre-Opened (`c:\Users\anura\Downloads\CampusPulse`):**
  - Verify AWS CLI identity: `aws sts get-caller-identity --output json` (Account `723237626872`).
  - Pre-test read-only verification script: `.\scripts\post-deploy-verify.ps1 -ReadOnlySmoke`
  - Keep ready: `.\scripts\canary-demo.ps1 -Environment dev -Region us-east-1`
- [ ] **6. Pre-Opened Browser Tabs (In Order):**
  1. Live App: `https://main.daho2asq5lw8c.amplifyapp.com`
  2. GitHub Repo & Actions Run `49084074773`: `https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/49084074773`
  3. AWS CodePipeline (`us-east-1`): `CampusPulse-CICD-Pipeline` (Execution `791985d2-94cc-4dd6-a4b2-c8fda0329fe2`)
  4. AWS CodeDeploy (`us-east-1`): `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP` (`d-RO8JIFYBN` & `d-T227E8XBN` -> `d-XC0I8UWBN`)
  5. AWS CloudWatch Dashboard: `CampusPulse-dev` + Alarms list
  6. AWS Budgets: `CampusPulse-Monthly-Budget` + your email inbox showing `CampusPulse Pre-Exam SNS Delivery Verification`
- [ ] **7. Sample Feedback Text Ready:** Keep `[DEMO] Live UC06 evaluation feedback submission test.` ready to type, and remember to delete that `[DEMO]` entry during the Admin Management demo.
- [ ] **8. Backup Ready:** Have `presentation/Live_Demo_Playbook.md` (with 2-minute emergency path) and `docs/CampusPulse.postman_collection.json` ready.
- [ ] **9. Demo Timing Plan (10–15 min total):**
  - Slides 1–20 walkthrough: ~10–12 min (or ~4–5 min if examiner skips straight to demo)
  - Live Demo (Sections A–H): ~5–7 min (or 2-min Emergency Path)
  - Viva Q&A: ~3–5 min
- [ ] **10. Post-Exam Reminder:** Do **NOT** delete AWS resources until the teacher finishes grading! Afterward run `.\scripts\cleanup-after-demo.ps1 -Execute -ConfirmDeleteFeedbackData` and save a cleanup screenshot.
