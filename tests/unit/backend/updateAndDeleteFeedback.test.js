import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler as deleteHandler } from "../../../backend/functions/deleteFeedback/index.js";
import { handler as updateHandler } from "../../../backend/functions/updateFeedback/index.js";
import { setDynamoDocClient } from "../../../backend/shared/dynamodb.js";

const ADMIN_CLAIMS = {
  sub: "admin-sub-123",
  "cognito:groups": ["Admin"],
};

const VALID_ID = "33333333-3333-4333-8333-333333333333";

describe("UpdateFeedback & DeleteFeedback Lambdas", () => {
  let mockSend;

  beforeEach(() => {
    process.env.FEEDBACK_TABLE_NAME = "CampusPulse-Feedback-test";
    mockSend = vi.fn();
    setDynamoDocClient({ send: mockSend });
  });

  it("blocks unauthorized update and delete requests", async () => {
    const uRes = await updateHandler({ pathParameters: { id: VALID_ID }, body: "{}" });
    const dRes = await deleteHandler({ pathParameters: { id: VALID_ID } });
    expect(uRes.statusCode).toBe(401);
    expect(dRes.statusCode).toBe(401);
  });

  it("updates feedback cleanly for valid admin request", async () => {
    mockSend.mockResolvedValueOnce({
      Attributes: {
        feedbackId: VALID_ID,
        subject: "Web Technologies",
        faculty: "Prof. Arjun Deshmukh",
        rating: 4,
        comments: "Updated helpful feedback",
        createdAt: "2026-12-10T09:00:00.000Z",
        updatedAt: "2026-12-10T10:00:00.000Z",
      },
    });

    const res = await updateHandler({
      pathParameters: { id: VALID_ID },
      body: JSON.stringify({ rating: 4, comments: "Updated helpful feedback" }),
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    expect(mockSend.mock.calls[0][0].constructor.name).toBe("UpdateCommand");
    expect(JSON.parse(res.body).feedback.rating).toBe(4);
  });

  it("returns 404 when updating non-existent feedback record", async () => {
    const err = new Error("Conditional check failed");
    err.name = "ConditionalCheckFailedException";
    mockSend.mockRejectedValueOnce(err);

    const res = await updateHandler({
      pathParameters: { id: VALID_ID },
      body: JSON.stringify({ rating: 5 }),
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(404);
  });

  it("returns 400 when update payload has no updatable fields", async () => {
    const res = await updateHandler({
      pathParameters: { id: VALID_ID },
      body: JSON.stringify({}),
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });
    expect(res.statusCode).toBe(400);
  });

  it("deletes feedback cleanly for valid admin request", async () => {
    mockSend.mockResolvedValueOnce({});

    const res = await deleteHandler({
      pathParameters: { id: VALID_ID },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    expect(mockSend.mock.calls[0][0].constructor.name).toBe("DeleteCommand");
    expect(JSON.parse(res.body).feedbackId).toBe(VALID_ID);
  });
});
