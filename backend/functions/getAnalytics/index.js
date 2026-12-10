import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { authorizeAdmin } from "../../shared/auth.js";
import { ENTITY_TYPE_FEEDBACK, MAX_RATING, MIN_RATING } from "../../shared/constants.js";
import { getDynamoDocClient, getTableName } from "../../shared/dynamodb.js";
import { handleHandlerError } from "../../shared/errorHandler.js";
import { logInfo } from "../../shared/logger.js";
import { errorResponse, successResponse } from "../../shared/response.js";

export function computeAnalytics(items = []) {
  const totalFeedback = items.length;
  const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const subjectMap = new Map();
  const facultyMap = new Map();
  const dateMap = new Map();

  let ratingSum = 0;

  for (const item of items) {
    const rating = Number(item.rating);
    if (rating >= MIN_RATING && rating <= MAX_RATING) {
      ratingSum += rating;
      ratingCounts[rating] = (ratingCounts[rating] || 0) + 1;
    }

    if (item.subject) {
      const entry = subjectMap.get(item.subject) || {
        subject: item.subject,
        count: 0,
        sum: 0,
        minRating: MAX_RATING,
        maxRating: MIN_RATING,
      };
      entry.count += 1;
      entry.sum += rating;
      entry.minRating = Math.min(entry.minRating, rating);
      entry.maxRating = Math.max(entry.maxRating, rating);
      subjectMap.set(item.subject, entry);
    }

    if (item.faculty) {
      const entry = facultyMap.get(item.faculty) || {
        faculty: item.faculty,
        count: 0,
        sum: 0,
      };
      entry.count += 1;
      entry.sum += rating;
      facultyMap.set(item.faculty, entry);
    }

    if (item.createdAt) {
      const dateKey = String(item.createdAt).slice(0, 10);
      const entry = dateMap.get(dateKey) || { date: dateKey, count: 0, sum: 0 };
      entry.count += 1;
      entry.sum += rating;
      dateMap.set(dateKey, entry);
    }
  }

  const averageRating = totalFeedback > 0 ? Number((ratingSum / totalFeedback).toFixed(2)) : 0;

  const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    label: `${rating} Star${rating > 1 ? "s" : ""}`,
    count: ratingCounts[rating] || 0,
    percentage: totalFeedback > 0 ? Number((((ratingCounts[rating] || 0) / totalFeedback) * 100).toFixed(1)) : 0,
  }));

  const subjectStats = Array.from(subjectMap.values())
    .map((entry) => ({
      subject: entry.subject,
      count: entry.count,
      averageRating: Number((entry.sum / entry.count).toFixed(2)),
      minRating: entry.minRating,
      maxRating: entry.maxRating,
    }))
    .sort((a, b) => b.count - a.count || b.averageRating - a.averageRating);

  const facultyStats = Array.from(facultyMap.values())
    .map((entry) => ({
      faculty: entry.faculty,
      count: entry.count,
      averageRating: Number((entry.sum / entry.count).toFixed(2)),
    }))
    .sort((a, b) => b.averageRating - a.averageRating || b.count - a.count);

  const trendByDate = Array.from(dateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14)
    .map((entry) => ({
      date: entry.date,
      count: entry.count,
      averageRating: Number((entry.sum / entry.count).toFixed(2)),
    }));

  const recentFeedback = items.slice(0, 5).map((item) => ({
    feedbackId: item.feedbackId,
    subject: item.subject,
    faculty: item.faculty,
    rating: item.rating,
    comments: item.comments,
    createdAt: item.createdAt,
  }));

  return {
    totalFeedback,
    averageRating,
    ratingDistribution,
    subjectStats,
    facultyStats,
    trendByDate,
    recentFeedback,
    runtimeInfo: {
      functionVersion: process.env.AWS_LAMBDA_FUNCTION_VERSION || "$LATEST",
      environment: process.env.ENVIRONMENT || "dev",
    },
  };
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
    const allItems = [];
    let exclusiveStartKey;

    do {
      const res = await docClient.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "EntityCreatedAtIndex",
          KeyConditionExpression: "#entityType = :entityType",
          ExpressionAttributeNames: { "#entityType": "entityType" },
          ExpressionAttributeValues: { ":entityType": ENTITY_TYPE_FEEDBACK },
          ProjectionExpression: "feedbackId, subject, faculty, rating, comments, createdAt",
          ScanIndexForward: false,
          ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
        })
      );

      if (res.Items?.length) {
        allItems.push(...res.Items);
      }
      exclusiveStartKey = res.LastEvaluatedKey;
    } while (exclusiveStartKey);

    const analytics = computeAnalytics(allItems);

    logInfo("analytics.computed", {
      requestId,
      totalFeedback: analytics.totalFeedback,
      adminSub: auth.user.sub,
    });

    return successResponse(200, { analytics });
  } catch (err) {
    return handleHandlerError("analytics.get_failed", err, requestId);
  }
}
