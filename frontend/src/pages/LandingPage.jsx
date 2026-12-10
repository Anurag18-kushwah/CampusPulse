import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  GitBranch,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
} from "lucide-react";

const FEATURES = [
  {
    icon: MessageSquarePlus,
    title: "Frictionless Student Feedback",
    description:
      "Submit course, faculty, and campus facility ratings in seconds without mandatory student sign-up. Optional IDs are SHA-256 anonymized.",
  },
  {
    icon: Database,
    title: "DynamoDB GSI Querying",
    description:
      "Indexed by subject, faculty, and timestamp for fast paginated retrieval without expensive full-table scans.",
  },
  {
    icon: Lock,
    title: "Cognito Admin RBAC",
    description:
      "Protected administrator endpoints enforced by API Gateway Cognito Authorizer and independent Lambda Admin group verification.",
  },
  {
    icon: GitBranch,
    title: "Canary Releases & Rollback",
    description:
      "Production Lambda functions deploy via CodeDeploy Canary10Percent5Minutes with CloudWatch alarms and automatic rollback.",
  },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-slate-50 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs">
              <Activity className="h-3.5 w-3.5" />
              AWS Serverless Architecture · Canary10Percent5Minutes
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Elevate Academic Quality with Real-Time Student Feedback
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              CampusPulse connects students and academic administrators on a secure, scalable AWS
              serverless platform—combining anonymous feedback collection, instant analytics, and
              zero-downtime Canary deployments.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/feedback"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 sm:w-auto"
              >
                Submit Student Feedback
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:w-auto"
              >
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                Administrator Sign In
              </Link>
            </div>
          </div>

          {/* Architecture Pill Strip */}
          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-4">
            {[
              { label: "Compute", value: "Lambda Node 22.x" },
              { label: "Database", value: "DynamoDB + 3 GSIs" },
              { label: "Identity", value: "Amazon Cognito" },
              { label: "Deployment", value: "CodeDeploy Canary" },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {item.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Production-Grade DevOps &amp; Serverless Engineering
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Built end-to-end with Infrastructure as Code, automated CI/CD, and CloudWatch
              observability.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="mb-4 inline-flex rounded-xl bg-indigo-50 p-3 text-indigo-600">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Overview */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Designed for Both Students and Faculty Leadership
              </h2>
              <ul className="mt-6 space-y-4">
                {[
                  "Students rate subjects, faculty, and campus facilities in under 30 seconds.",
                  "Administrators inspect live rating distributions, subject trends, and faculty metrics.",
                  "Every edit and deletion is validated with Zod schemas and conditional DynamoDB writes.",
                  "CodePipeline automates testing, SAM packaging, manual production approval, and Canary traffic shifting.",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-slate-100 shadow-lg">
              <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <BarChart3 className="h-4 w-4 text-indigo-400" />
                  REST API &amp; Canary Pipeline
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                  Zero-Downtime Ready
                </span>
              </div>
              <div className="space-y-3 font-mono text-xs text-slate-300">
                <div className="rounded-lg bg-slate-800/80 p-3">
                  <span className="text-emerald-400">POST /feedback</span> · Public · Zod Validation
                </div>
                <div className="rounded-lg bg-slate-800/80 p-3">
                  <span className="text-indigo-400">GET /feedback</span> · Admin · GSI Pagination
                </div>
                <div className="rounded-lg bg-slate-800/80 p-3">
                  <span className="text-amber-400">PUT/DELETE /feedback/&#123;id&#125;</span> · Admin ·
                  Conditional Write
                </div>
                <div className="rounded-lg bg-slate-800/80 p-3">
                  <span className="text-sky-400">GET /analytics</span> · Admin · Real-Time Metrics
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
