import { DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { authorizeAdmin } from "../../shared/auth.js";
import { getDynamoDocClient, getTableName } from "../../shared/dynamodb.js";
import { handleHandlerError } from "../../shared/errorHandler.js";
import { logInfo } from "../../shared/logger.js";
import { errorResponse, successResponse } from "../../shared/response.js";
import { feedbackIdSchema } from "../../shared/validation.js";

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
    const docClient = getDynamoDocClient();

    await docClient.send(
      new DeleteCommand({
        TableName: getTableName(),
        Key: { feedbackId },
        ConditionExpression: "attribute_exists(feedbackId)",
        ReturnValues: "ALL_OLD",
      })
    );

    logInfo("feedback.deleted", {
      requestId,
      feedbackId,
      adminSub: auth.user.sub,
    });

    return successResponse(200, { feedbackId }, "Feedback deleted successfully");
  } catch (err) {
    return handleHandlerError("feedback.delete_failed", err, requestId);
  }
}
