import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/functions/getFeedback/index.js";
import { setDynamoDocClient } from "../../../backend/shared/dynamodb.js";

const ADMIN_CLAIMS = {
  sub: "admin-sub-123",
  email: "admin@campus.edu",
  "cognito:groups": "Admin",
};

describe("GetFeedback Lambda", () => {
  let mockSend;

  beforeEach(() => {
    process.env.FEEDBACK_TABLE_NAME = "CampusPulse-Feedback-test";
    mockSend = vi.fn();
    setDynamoDocClient({ send: mockSend });
  });

  it("returns 401 when request has no authentication claims or token", async () => {
    const res = await handler({ httpMethod: "GET", requestContext: {} });
    expect(res.statusCode).toBe(401);
  });

  it("returns 403 when authenticated user is not in Admin group", async () => {
    const res = await handler({
      httpMethod: "GET",
      requestContext: {
        authorizer: {
          claims: { sub: "student-1", "cognito:groups": "Students" },
        },
      },
    });
    expect(res.statusCode).toBe(403);
  });

  it("lists feedback using EntityCreatedAtIndex and returns pagination nextToken", async () => {
    mockSend.mockResolvedValueOnce({
      Items: [
        {
          feedbackId: "11111111-1111-4111-8111-111111111111",
          entityType: "FEEDBACK",
          subject: "Machine Learning",
          faculty: "Dr. Meera Iyer",
          rating: 5,
          comments: "Excellent lab assignments",
          createdAt: "2026-12-10T10:00:00.000Z",
          updatedAt: "2026-12-10T10:00:00.000Z",
        },
      ],
      LastEvaluatedKey: {
        feedbackId: "11111111-1111-4111-8111-111111111111",
        entityType: "FEEDBACK",
        createdAt: "2026-12-10T10:00:00.000Z",
      },
    });

    const res = await handler({
      httpMethod: "GET",
      queryStringParameters: { limit: "1" },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.items).toHaveLength(1);
    expect(body.nextToken).toBeTruthy();

    const cmd = mockSend.mock.calls[0][0];
    expect(cmd.constructor.name).toBe("QueryCommand");
    expect(cmd.input.IndexName).toBe("EntityCreatedAtIndex");
  });

  it("queries SubjectCreatedAtIndex when subject filter is specified", async () => {
    mockSend.mockResolvedValueOnce({ Items: [] });

    const res = await handler({
      httpMethod: "GET",
      queryStringParameters: { subject: "Database Management Systems" },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    const cmd = mockSend.mock.calls[0][0];
    expect(cmd.input.IndexName).toBe("SubjectCreatedAtIndex");
  });

  it("queries FacultyCreatedAtIndex when faculty filter is specified", async () => {
    mockSend.mockResolvedValueOnce({ Items: [] });

    const res = await handler({
      httpMethod: "GET",
      queryStringParameters: { faculty: "Prof. Vikram Kulkarni" },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(200);
    const cmd = mockSend.mock.calls[0][0];
    expect(cmd.input.IndexName).toBe("FacultyCreatedAtIndex");
  });

  it("fetches single feedback by UUID and returns 404 if missing", async () => {
    const validId = "22222222-2222-4222-8222-222222222222";
    mockSend.mockResolvedValueOnce({ Item: undefined });

    const res = await handler({
      httpMethod: "GET",
      pathParameters: { id: validId },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });

    expect(res.statusCode).toBe(404);
    expect(mockSend.mock.calls[0][0].constructor.name).toBe("GetCommand");
  });

  it("rejects malformed pagination token with 400", async () => {
    const res = await handler({
      httpMethod: "GET",
      queryStringParameters: { nextToken: "not-valid-base64-json" },
      requestContext: { authorizer: { claims: ADMIN_CLAIMS } },
    });
    expect(res.statusCode).toBe(400);
  });
});
