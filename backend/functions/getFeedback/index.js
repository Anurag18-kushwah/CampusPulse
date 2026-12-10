import { GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { authorizeAdmin } from "../../shared/auth.js";
import { ENTITY_TYPE_FEEDBACK } from "../../shared/constants.js";
import { getDynamoDocClient, getTableName } from "../../shared/dynamodb.js";
import { handleHandlerError } from "../../shared/errorHandler.js";
import { logInfo } from "../../shared/logger.js";
import { errorResponse, successResponse } from "../../shared/response.js";
import {
  BadRequestError,
  feedbackIdSchema,
  listFeedbackQuerySchema,
} from "../../shared/validation.js";

function formatFeedback(item) {
  return {
    feedbackId: item.feedbackId,
    subject: item.subject,
    faculty: item.faculty,
    rating: item.rating,
    comments: item.comments,
    studentId: item.studentId || "anonymous",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function encodeNextToken(key) {
  if (!key) {
    return null;
  }
  return Buffer.from(JSON.stringify(key), "utf8").toString("base64url");
}

function decodeNextToken(token) {
  if (!token) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || !parsed.feedbackId) {
      throw new Error("Invalid key structure");
    }
    return parsed;
  } catch {
    throw new BadRequestError("Invalid pagination token");
  }
}

function buildIndexKeyFromItem(item, indexName) {
  const key = {
    feedbackId: item.feedbackId,
    createdAt: item.createdAt,
  };
  if (indexName === "SubjectCreatedAtIndex") {
    key.subject = item.subject;
  } else if (indexName === "FacultyCreatedAtIndex") {
    key.faculty = item.faculty;
  } else {
    key.entityType = item.entityType || ENTITY_TYPE_FEEDBACK;
  }
  return key;
}

function buildQueryInput(filters, tableName, exclusiveStartKey, pageLimit) {
  const names = {};
  const values = {};
  const filterClauses = [];

  let indexName = "EntityCreatedAtIndex";
  let keyCondition = "#entityType = :entityType";
  names["#entityType"] = "entityType";
  values[":entityType"] = ENTITY_TYPE_FEEDBACK;

  if (filters.subject) {
    indexName = "SubjectCreatedAtIndex";
    keyCondition = "#subject = :subject";
    delete names["#entityType"];
    delete values[":entityType"];
    names["#subject"] = "subject";
    values[":subject"] = filters.subject;

    if (filters.faculty) {
      names["#faculty"] = "faculty";
      values[":faculty"] = filters.faculty;
      filterClauses.push("#faculty = :faculty");
    }
  } else if (filters.faculty) {
    indexName = "FacultyCreatedAtIndex";
    keyCondition = "#faculty = :faculty";
    delete names["#entityType"];
    delete values[":entityType"];
    names["#faculty"] = "faculty";
    values[":faculty"] = filters.faculty;
  }

  if (filters.rating !== undefined) {
    names["#rating"] = "rating";
    values[":rating"] = filters.rating;
    filterClauses.push("#rating = :rating");
  }

  const input = {
    TableName: tableName,
    IndexName: indexName,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    ScanIndexForward: false,
    Limit: pageLimit,
  };

  if (filterClauses.length > 0) {
    input.FilterExpression = filterClauses.join(" AND ");
  }

  if (exclusiveStartKey) {
    input.ExclusiveStartKey = exclusiveStartKey;
  }

  return input;
}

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

    const docClient = getDynamoDocClient();
    const tableName = getTableName();
    const rawId = event?.pathParameters?.id;

    if (rawId !== undefined) {
      const feedbackId = feedbackIdSchema.parse(rawId);
      const res = await docClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { feedbackId },
        })
      );

      if (!res.Item) {
        return errorResponse(404, "Feedback record not found");
      }

      logInfo("feedback.fetched_one", {
        requestId,
        feedbackId,
        adminSub: auth.user.sub,
      });

      return successResponse(200, {
        feedback: formatFeedback(res.Item),
      });
    }

    const query = listFeedbackQuerySchema.parse(event?.queryStringParameters || {});
    let startKey = decodeNextToken(query.nextToken);
    const searchNeedle = query.search ? query.search.toLowerCase() : null;

    const collected = [];
    let lastEvaluatedKey = null;
    let activeIndexName = "EntityCreatedAtIndex";
    let iterations = 0;
    const maxIterations = 10;

    while (collected.length < query.limit && iterations < maxIterations) {
      iterations += 1;
      const remaining = query.limit - collected.length;
      const fetchLimit = searchNeedle ? Math.min(Math.max(remaining * 2, 25), 100) : remaining;
      const input = buildQueryInput(query, tableName, startKey, fetchLimit);
      activeIndexName = input.IndexName;

      const res = await docClient.send(new QueryCommand(input));
      const batch = res.Items || [];

      const filtered = searchNeedle
        ? batch.filter(
            (item) =>
              item.subject?.toLowerCase().includes(searchNeedle) ||
              item.faculty?.toLowerCase().includes(searchNeedle) ||
              item.comments?.toLowerCase().includes(searchNeedle)
          )
        : batch;

      collected.push(...filtered);
      lastEvaluatedKey = res.LastEvaluatedKey || null;

      if (!lastEvaluatedKey) {
        break;
      }
      startKey = lastEvaluatedKey;
    }

    let finalItems = collected;
    let outputLastKey = lastEvaluatedKey;

    if (collected.length > query.limit) {
      finalItems = collected.slice(0, query.limit);
      const lastItem = finalItems[finalItems.length - 1];
      outputLastKey = buildIndexKeyFromItem(lastItem, activeIndexName);
    }

    logInfo("feedback.listed", {
      requestId,
      count: finalItems.length,
      hasNextToken: Boolean(outputLastKey),
      adminSub: auth.user.sub,
    });

    return successResponse(200, {
      items: finalItems.map(formatFeedback),
      count: finalItems.length,
      nextToken: encodeNextToken(outputLastKey),
    });
  } catch (err) {
    return handleHandlerError("feedback.get_failed", err, requestId);
  }
}
