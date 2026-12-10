import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { authorizeAdmin } from "../../shared/auth.js";
import { getDynamoDocClient, getTableName } from "../../shared/dynamodb.js";
import { handleHandlerError } from "../../shared/errorHandler.js";
import { logInfo } from "../../shared/logger.js";
import { errorResponse, successResponse } from "../../shared/response.js";
import {
  feedbackIdSchema,
  parseJsonBody,
  updateFeedbackSchema,
} from "../../shared/validation.js";

export async function handler(event) {
  const requestId = event?.requestContext?.requestId;

  if (event?.httpMethod === "OPTIONS") {
    return successResponse(200, { ok: true });
  }

  try {
    const auth = await authorizeAdmin(event);
    if (!auth.authorized) {
      return errorResponse(auth.statusCode, auth.error);
    }

    const feedbackId = feedbackIdSchema.parse(event?.pathParameters?.id);
    const rawBody = parseJsonBody(event);
    const parsed = updateFeedbackSchema.parse(rawBody);

    const setExpressions = ["#updatedAt = :updatedAt"];
    const names = { "#updatedAt": "updatedAt" };
    const values = { ":updatedAt": new Date().toISOString() };

    for (const field of ["subject", "faculty", "rating", "comments"]) {
      if (parsed[field] !== undefined) {
        names[`#${field}`] = field;
        values[`:${field}`] = parsed[field];
        setExpressions.push(`#${field} = :${field}`);
      }
    }

    const docClient = getDynamoDocClient();
    const res = await docClient.send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { feedbackId },
        UpdateExpression: `SET ${setExpressions.join(", ")}`,
        ConditionExpression: "attribute_exists(feedbackId)",
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: "ALL_NEW",
      })
    );

    const updated = res.Attributes;
    logInfo("feedback.updated", {
      requestId,
      feedbackId,
      adminSub: auth.user.sub,
    });

    return successResponse(
      200,
      {
        feedback: {
          feedbackId: updated.feedbackId,
          subject: updated.subject,
          faculty: updated.faculty,
          rating: updated.rating,
          comments: updated.comments,
          studentId: updated.studentId || "anonymous",
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt,
        },
      },
      "Feedback updated successfully"
    );
  } catch (err) {
    return handleHandlerError("feedback.update_failed", err, requestId);
  }
}
