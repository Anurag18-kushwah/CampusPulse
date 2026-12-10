import { beforeEach, describe, expect, it } from "vitest";
import { handler as createFeedback } from "../../backend/functions/createFeedback/index.js";
import { handler as deleteFeedback } from "../../backend/functions/deleteFeedback/index.js";
import { handler as getAnalytics } from "../../backend/functions/getAnalytics/index.js";
import { handler as getFeedback } from "../../backend/functions/getFeedback/index.js";
import { handler as updateFeedback } from "../../backend/functions/updateFeedback/index.js";
import { setDynamoDocClient } from "../../backend/shared/dynamodb.js";

function createInMemoryDynamoClient() {
  const store = new Map();

  return {
    async send(command) {
      const cmdName = command?.constructor?.name;
      if (cmdName === "PutCommand") {
        const { Item, ConditionExpression } = command.input;
        if (ConditionExpression?.includes("attribute_not_exists") && store.has(Item.feedbackId)) {
          const err = new Error("Duplicate key");
          err.name = "ConditionalCheckFailedException";
          throw err;
        }
        store.set(Item.feedbackId, structuredClone(Item));
        return {};
      }

      if (cmdName === "GetCommand") {
        const item = store.get(command.input.Key.feedbackId);
        return { Item: item ? structuredClone(item) : undefined };
      }

      if (cmdName === "UpdateCommand") {
        const id = command.input.Key.feedbackId;
        if (!store.has(id)) {
          const err = new Error("Not found");
          err.name = "ConditionalCheckFailedException";
          throw err;
        }
        const existing = structuredClone(store.get(id));
        const vals = command.input.ExpressionAttributeValues || {};
        for (const field of ["subject", "faculty", "rating", "comments", "updatedAt"]) {
          if (vals[`:${field}`] !== undefined) {
            existing[field] = vals[`:${field}`];
          }
        }
        store.set(id, existing);
        return { Attributes: structuredClone(existing) };
      }

      if (cmdName === "DeleteCommand") {
        const id = command.input.Key.feedbackId;
        if (!store.has(id)) {
          const err = new Error("Not found");
          err.name = "ConditionalCheckFailedException";
          throw err;
        }
        const old = store.get(id);
        store.delete(id);
        return { Attributes: structuredClone(old) };
      }

      if (cmdName === "QueryCommand") {
        const { IndexName, ExpressionAttributeValues, Limit = 100, ExclusiveStartKey } = command.input;
        let items = Array.from(store.values());

        if (IndexName === "SubjectCreatedAtIndex") {
          items = items.filter((i) => i.subject === ExpressionAttributeValues[":subject"]);
        } else if (IndexName === "FacultyCreatedAtIndex") {
          items = items.filter((i) => i.faculty === ExpressionAttributeValues[":faculty"]);
        } else {
          items = items.filter((i) => i.entityType === ExpressionAttributeValues[":entityType"]);
        }

        if (ExpressionAttributeValues[":rating"] !== undefined) {
          items = items.filter((i) => i.rating === ExpressionAttributeValues[":rating"]);
        }

        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        let startIdx = 0;
        if (ExclusiveStartKey?.feedbackId) {
          const foundIdx = items.findIndex((i) => i.feedbackId === ExclusiveStartKey.feedbackId);
          if (foundIdx >= 0) {
            startIdx = foundIdx + 1;
          }
        }

        const page = items.slice(startIdx, startIdx + Limit);
        const hasMore = startIdx + Limit < items.length;
        const lastItem = page[page.length - 1];

        return {
          Items: page.map((i) => structuredClone(i)),
          LastEvaluatedKey:
            hasMore && lastItem
              ? {
                  feedbackId: lastItem.feedbackId,
                  entityType: lastItem.entityType,
                  createdAt: lastItem.createdAt,
                }
              : undefined,
        };
      }

      throw new Error(`Unsupported command: ${command?.constructor?.name}`);
    },
  };
}

const ADMIN_EVENT_CTX = {
  authorizer: {
    claims: {
      sub: "admin-int-1",
      email: "admin@campus.edu",
      "cognito:groups": "Admin",
    },
  },
};

describe("CampusPulse End-to-End Backend Integration", () => {
  beforeEach(() => {
    process.env.FEEDBACK_TABLE_NAME = "CampusPulse-Feedback-integration";
    setDynamoDocClient(createInMemoryDynamoClient());
  });

  it("executes full CRUD, pagination, filtering, analytics, and RBAC workflow", async () => {
    // 1. Public student creates 3 feedback items
    const submissions = [
      {
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 5,
        comments: "Canary deployment demo was super clear!",
      },
      {
        subject: "Database Management Systems",
        faculty: "Prof. Rajesh Verma",
        rating: 4,
        comments: "Good DynamoDB GSI indexing examples.",
      },
      {
        subject: "Cloud Computing & DevOps",
        faculty: "Dr. Ananya Sharma",
        rating: 3,
        comments: "More time on CloudWatch alarms would help.",
      },
    ];

    const createdIds = [];
    for (const payload of submissions) {
      const res = await createFeedback({
        httpMethod: "POST",
        body: JSON.stringify(payload),
      });
      expect(res.statusCode).toBe(201);
      createdIds.push(JSON.parse(res.body).feedback.feedbackId);
    }

    // 2. Unauthorized user cannot read analytics or list feedback
    const unauthAnalytics = await getAnalytics({ httpMethod: "GET" });
    expect(unauthAnalytics.statusCode).toBe(401);

    // 3. Admin paginates through feedback (limit=2 -> page 1 + page 2)
    const page1Res = await getFeedback({
      httpMethod: "GET",
      queryStringParameters: { limit: "2" },
      requestContext: ADMIN_EVENT_CTX,
    });
    expect(page1Res.statusCode).toBe(200);
    const page1 = JSON.parse(page1Res.body);
    expect(page1.items).toHaveLength(2);
    expect(page1.nextToken).toBeTruthy();

    const page2Res = await getFeedback({
      httpMethod: "GET",
      queryStringParameters: { limit: "2", nextToken: page1.nextToken },
      requestContext: ADMIN_EVENT_CTX,
    });
    const page2 = JSON.parse(page2Res.body);
    expect(page2.items).toHaveLength(1);
    expect(page2.nextToken).toBeNull();

    // 4. Admin updates item #3 rating from 3 -> 5
    const updateRes = await updateFeedback({
      httpMethod: "PUT",
      pathParameters: { id: createdIds[2] },
      body: JSON.stringify({ rating: 5 }),
      requestContext: ADMIN_EVENT_CTX,
    });
    expect(updateRes.statusCode).toBe(200);
    expect(JSON.parse(updateRes.body).feedback.rating).toBe(5);

    // 5. Admin inspects analytics (average rating should now be (5+4+5)/3 = 4.67)
    const analyticsRes = await getAnalytics({
      httpMethod: "GET",
      requestContext: ADMIN_EVENT_CTX,
    });
    expect(analyticsRes.statusCode).toBe(200);
    const { analytics } = JSON.parse(analyticsRes.body);
    expect(analytics.totalFeedback).toBe(3);
    expect(analytics.averageRating).toBe(4.67);

    // 6. Admin deletes item #2 and confirms 404 on subsequent lookup
    const delRes = await deleteFeedback({
      httpMethod: "DELETE",
      pathParameters: { id: createdIds[1] },
      requestContext: ADMIN_EVENT_CTX,
    });
    expect(delRes.statusCode).toBe(200);

    const getMissingRes = await getFeedback({
      httpMethod: "GET",
      pathParameters: { id: createdIds[1] },
      requestContext: ADMIN_EVENT_CTX,
    });
    expect(getMissingRes.statusCode).toBe(404);
  });
});
