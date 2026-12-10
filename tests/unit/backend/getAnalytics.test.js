import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeAnalytics, handler } from "../../../backend/functions/getAnalytics/index.js";
import { setDynamoDocClient } from "../../../backend/shared/dynamodb.js";

const ADMIN_CLAIMS = {
  sub: "admin-sub-123",
  "cognito:groups": "Admin",
};

describe("GetAnalytics Lambda", () => {
  let mockSend;

  beforeEach(() => {
    process.env.FEEDBACK_TABLE_NAME = "CampusPulse-Feedback-test";
    mockSend = vi.fn();
    setDynamoDocClient({ send: mockSend });
  });

  it("computes accurate rating averages, distribution, subject and faculty stats", () => {
    const analytics = computeAnalytics([
      {
        feedbackId: "id-1",
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 5,
        comments: "Great course",
        createdAt: "2026-12-10T10:00:00.000Z",
      },
      {
        feedbackId: "id-2",
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 3,
        comments: "Good labs",
        createdAt: "2026-12-09T10:00:00.000Z",
      },
      {
        feedbackId: "id-3",
        subject: "Operating Systems",
        faculty: "Prof. Rajesh Verma",
        rating: 4,
        comments: "Clear concepts",
        createdAt: "2026-12-10T08:00:00.000Z",
      },
    ]);

    expect(analytics.totalFeedback).toBe(3);
    expect(analytics.averageRating).toBe(4);
    expect(analytics.ratingDistribution.find((r) => r.rating === 5).count).toBe(1);
    expect(analytics.subjectStats[0].subject).toBe("Cloud Computing & DevOps");
    expect(analytics.subjectStats[0].averageRating).toBe(4);
    expect(analytics.facultyStats).toHaveLength(2);
    expect(analytics.trendByDate).toHaveLength(2);
  });

  it("paginates through multiple DynamoDB Query pages", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            feedbackId: "id-1",
            subject: "Web Technologies",
            faculty: "Prof. Arjun Deshmukh",
            rating: 5,
            comments: "Awesome",
            createdAt: "2026-12-10T12:00:00.000Z",
          },
        ],
        LastEvaluatedKey: { feedbackId: "id-1" },
      })
      .mockResolvedValueOnce({
        Items: [
          {
            feedbackId: "id-2",
            subject: "Web Technologies",
            faculty: "Prof. Arjun Deshmukh",
            rating: 3,
            comments: "Okay",
            createdAt: "2026-12-10T11:00:00.000Z",
          },
        ],
      });

    const res = await handler({
      httpMethod: "GET",
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    expect(mockSend).toHaveBeenCalledTimes(2);
    const body = JSON.parse(res.body);
    expect(body.analytics.totalFeedback).toBe(2);
    expect(body.analytics.averageRating).toBe(4);
  });

  it("blocks non-admin access with 403", async () => {
    const res = await handler({
      httpMethod: "GET",
      requestContext: { authorizer: { claims: { sub: "user-1", "cognito:groups": "" } } },
    });
    expect(res.statusCode).toBe(403);
  });
});
