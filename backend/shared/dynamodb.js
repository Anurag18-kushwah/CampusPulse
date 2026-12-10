import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

let docClientInstance = null;

export function getDynamoDocClient() {
  if (!docClientInstance) {
    const clientConfig = {};
    if (process.env.DYNAMODB_ENDPOINT) {
      clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
    }
    const baseClient = new DynamoDBClient(clientConfig);
    docClientInstance = DynamoDBDocumentClient.from(baseClient, {
      marshallOptions: {
        removeUndefinedValues: true,
        convertEmptyValues: false,
      },
    });
  }
  return docClientInstance;
}

export function setDynamoDocClient(customClient) {
  docClientInstance = customClient;
}

export function getTableName() {
  const tableName = process.env.FEEDBACK_TABLE_NAME;
  if (!tableName) {
    throw new Error("FEEDBACK_TABLE_NAME environment variable is not configured");
  }
  return tableName;
}
