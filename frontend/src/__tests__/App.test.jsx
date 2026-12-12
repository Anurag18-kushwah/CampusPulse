import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import AdminLoginPage from "../pages/AdminLoginPage";
import LandingPage from "../pages/LandingPage";
import StudentFeedbackPage from "../pages/StudentFeedbackPage";
import * as api from "../services/api";

describe("CampusPulse Frontend Components", () => {
  it("renders LandingPage with primary navigation CTAs", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Elevate Academic Quality with Real-Time Student Feedback/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Submit Student Feedback/i })).toHaveAttribute(
      "href",
      "/feedback"
    );
    expect(screen.getByRole("link", { name: /Administrator Sign In/i })).toHaveAttribute(
      "href",
      "/admin/login"
    );
  });

  it("shows validation errors when submitting empty StudentFeedbackPage", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <StudentFeedbackPage />
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Submit Feedback/i }));

    expect(screen.getByText(/Please select or enter a valid subject/i)).toBeInTheDocument();
    expect(screen.getByText(/Please select or enter a faculty member/i)).toBeInTheDocument();
    expect(screen.getByText(/Please select a rating from 1 to 5 stars/i)).toBeInTheDocument();
  });

  it("submits valid student feedback and displays confirmation card", async () => {
    const submitSpy = vi.spyOn(api, "submitFeedback").mockResolvedValueOnce({
      message: "Feedback submitted successfully",
      feedback: {
        feedbackId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 5,
        comments: "Very practical DevOps sessions!",
      },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <StudentFeedbackPage />
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Subject or Facility Category/i), {
      target: { value: "Cloud Computing & DevOps" },
    });
    fireEvent.change(screen.getByLabelText(/Faculty Member/i), {
      target: { value: "Dr. Ananya Sharma" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /Rate 5 stars/i }));
    fireEvent.change(screen.getByLabelText(/Detailed Comments/i), {
      target: { value: "Very practical DevOps sessions!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Feedback/i }));

    await waitFor(() => {
      expect(screen.getByText(/Feedback Submitted Successfully/i)).toBeInTheDocument();
    });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")).toBeInTheDocument();
  });

  it("renders AdminLoginPage with Cognito configuration notice when env vars are unset", async () => {
    vi.stubEnv("VITE_COGNITO_USER_POOL_ID", "");
    vi.stubEnv("VITE_COGNITO_USER_POOL_CLIENT_ID", "");
    vi.resetModules();

    const [
      { ToastProvider: IsolatedToastProvider },
      { AuthProvider: IsolatedAuthProvider },
      { default: IsolatedAdminLoginPage },
    ] = await Promise.all([
      import("../context/ToastContext"),
      import("../context/AuthContext"),
      import("../pages/AdminLoginPage"),
    ]);

    render(
      <MemoryRouter>
        <IsolatedToastProvider>
          <IsolatedAuthProvider>
            <IsolatedAdminLoginPage />
          </IsolatedAuthProvider>
        </IsolatedToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();
    expect(screen.getByText(/Cognito Not Configured/i)).toBeInTheDocument();

    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
