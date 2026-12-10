import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/functions/createFeedback/index.js";
import { setDynamoDocClient } from "../../../backend/shared/dynamodb.js";

describe("CreateFeedback Lambda", () => {
  let mockSend;

  beforeEach(() => {
    process.env.FEEDBACK_TABLE_NAME = "CampusPulse-Feedback-test";
    mockSend = vi.fn().mockResolvedValue({});
    setDynamoDocClient({ send: mockSend });
  });

  it("creates feedback successfully for a valid public request and anonymizes studentId", async () => {
    const event = {
      httpMethod: "POST",
      requestContext: { requestId: "req-1" },
      body: JSON.stringify({
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 5,
        comments: "<b>Great</b> hands-on AWS Canary deployment lab!",
        studentId: "2024CS042",
      }),
    };

    const res = await handler(event);
    expect(res.statusCode).toBe(201);

    const body = JSON.parse(res.body);
    expect(body.message).toBe("Feedback submitted successfully");
    expect(body.feedback.feedbackId).toBeDefined();
    expect(body.feedback.comments).toBe("Great hands-on AWS Canary deployment lab!");
    expect(body.feedback.studentId).toBeUndefined();

    expect(mockSend).toHaveBeenCalledTimes(1);
    const cmd = mockSend.mock.calls[0][0];
    expect(cmd.constructor.name).toBe("PutCommand");
    expect(cmd.input.Item.studentId).toMatch(/^anon_[a-f0-9]{16}$/);
    expect(cmd.input.Item.entityType).toBe("FEEDBACK");
  });

  it("rejects missing required fields with HTTP 400", async () => {
    const res = await handler({
      httpMethod: "POST",
      body: JSON.stringify({ subject: "Cloud Computing & DevOps" }),
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe("Validation failed");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("rejects ratings outside 1..5 or non-integer ratings", async () => {
    for (const invalidRating of [0, 6, 3.5, "5"]) {
      const res = await handler({
        httpMethod: "POST",
        body: JSON.stringify({
          subject: "Operating Systems",
          faculty: "Prof. Rajesh Verma",
          rating: invalidRating,
          comments: "Detailed review comment here.",
        }),
      });
      expect(res.statusCode).toBe(400);
    }
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON body with HTTP 400", async () => {
    const res = await handler({
      httpMethod: "POST",
      body: "{bad-json",
    });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toBe("Invalid JSON request body");
  });

  it("returns HTTP 500 when DynamoDB fails", async () => {
    mockSend.mockRejectedValueOnce(new Error("DynamoDB unavailable"));
    const res = await handler({
      httpMethod: "POST",
      body: JSON.stringify({
        subject: "Distributed Systems",
        faculty: "Dr. Priya Nair",
        rating: 4,
        comments: "Very informative lectures.",
      }),
    });
    expect(res.statusCode).toBe(500);
  });
});
