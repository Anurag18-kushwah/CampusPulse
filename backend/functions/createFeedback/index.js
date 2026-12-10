import { randomUUID } from "node:crypto";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { ENTITY_TYPE_FEEDBACK } from "../../shared/constants.js";
import { getDynamoDocClient, getTableName } from "../../shared/dynamodb.js";
import { handleHandlerError } from "../../shared/errorHandler.js";
import { logInfo } from "../../shared/logger.js";
import { successResponse } from "../../shared/response.js";
import { anonymizeStudentId } from "../../shared/sanitize.js";
import { createFeedbackSchema, parseJsonBody } from "../../shared/validation.js";

export async function handler(event) {
  const requestId = event?.requestContext?.requestId;

  if (event?.httpMethod === "OPTIONS") {
    return successResponse(200, { ok: true });
  }

  try {
    const rawBody = parseJsonBody(event);
    const parsed = createFeedbackSchema.parse(rawBody);

    const now = new Date().toISOString();
    const feedbackId = randomUUID();

    const item = {
      feedbackId,
      entityType: ENTITY_TYPE_FEEDBACK,
      studentId: anonymizeStudentId(parsed.studentId),
      subject: parsed.subject,
      faculty: parsed.faculty,
      rating: parsed.rating,
      comments: parsed.comments,
      createdAt: now,
      updatedAt: now,
    };

    const docClient = getDynamoDocClient();
    await docClient.send(
      new PutCommand({
        TableName: getTableName(),
        Item: item,
        ConditionExpression: "attribute_not_exists(feedbackId)",
      })
    );

    logInfo("feedback.created", {
      requestId,
      feedbackId,
      subject: item.subject,
      faculty: item.faculty,
      rating: item.rating,
    });

    return successResponse(
      201,
      {
        feedback: {
          feedbackId: item.feedbackId,
          subject: item.subject,
          faculty: item.faculty,
          rating: item.rating,
          comments: item.comments,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        },
      },
      "Feedback submitted successfully"
    );
  } catch (err) {
    return handleHandlerError("feedback.create_failed", err, requestId);
  }
}
