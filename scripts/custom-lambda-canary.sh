#!/usr/bin/env bash
set -euo pipefail

# Custom Native Lambda Weighted-Alias Canary Deployment & Rollback Verification
# NOTE: This is a custom weighted-alias canary (NOT AWS CodeDeploy).

FUNCTION_NAME="${FUNCTION_NAME:-CampusPulse-GetAnalytics-dev}"
ALIAS_NAME="${ALIAS_NAME:-live}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ALARM_NAMES="${ALARM_NAMES:-CampusPulse-GetAnalytics-Errors-dev CampusPulse-Api5XX-dev}"
PRIMARY_ALARM="${PRIMARY_ALARM:-CampusPulse-GetAnalytics-Errors-dev}"
CANARY_WEIGHT="${CANARY_WEIGHT:-0.1}"
OBSERVATION_SECONDS="${OBSERVATION_SECONDS:-15}"
SAMPLE_INVOCATIONS="${SAMPLE_INVOCATIONS:-20}"
SIMULATE_ROLLBACK="${SIMULATE_ROLLBACK:-false}"

STABLE_VERSION=""
CANDIDATE_VERSION=""
PROMOTED="false"
PAYLOAD_FILE="/tmp/campuspulse-canary-payload-$$.json"
OUT_FILE="/tmp/campuspulse-canary-out-$$.json"

cleanup() {
  local exit_code=$?
  rm -f "$PAYLOAD_FILE" "$OUT_FILE"
  if [[ "$PROMOTED" != "true" && -n "$STABLE_VERSION" ]]; then
    echo "=== SAFETY GUARD: Restoring ${FUNCTION_NAME}:${ALIAS_NAME} to 100% stable v${STABLE_VERSION} ==="
    aws lambda update-alias \
      --function-name "$FUNCTION_NAME" \
      --name "$ALIAS_NAME" \
      --function-version "$STABLE_VERSION" \
      --routing-config "AdditionalVersionWeights={}" \
      --region "$AWS_REGION" >/dev/null || true
    if [[ "$SIMULATE_ROLLBACK" == "true" ]]; then
      aws cloudwatch set-alarm-state \
        --alarm-name "$PRIMARY_ALARM" \
        --state-value OK \
        --state-reason "Canary rollback simulation cleanup completed" \
        --region "$AWS_REGION" >/dev/null || true
    fi
  fi
  exit "$exit_code"
}
trap cleanup EXIT INT TERM

echo "=== 1. Inspect Baseline Alias (${FUNCTION_NAME}:${ALIAS_NAME}) ==="
BEFORE_ALIAS_JSON=$(aws lambda get-alias --function-name "$FUNCTION_NAME" --name "$ALIAS_NAME" --region "$AWS_REGION" --output json)
STABLE_VERSION=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["FunctionVersion"])' "$BEFORE_ALIAS_JSON")
echo "Before Alias JSON: $BEFORE_ALIAS_JSON"
echo "Stable Version: v${STABLE_VERSION}"

# Ensure clean 100% baseline before shifting
aws lambda update-alias \
  --function-name "$FUNCTION_NAME" \
  --name "$ALIAS_NAME" \
  --function-version "$STABLE_VERSION" \
  --routing-config "AdditionalVersionWeights={}" \
  --region "$AWS_REGION" >/dev/null

echo "=== 2. Publish Candidate Lambda Version ==="
CANDIDATE_JSON=$(aws lambda publish-version \
  --function-name "$FUNCTION_NAME" \
  --description "Custom weighted-alias canary candidate (90/10 verification)" \
  --region "$AWS_REGION" \
  --output json)
CANDIDATE_VERSION=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["Version"])' "$CANDIDATE_JSON")
echo "Published Candidate Version: v${CANDIDATE_VERSION}"

echo "=== 3. Verify Candidate Version Configuration ==="
CANDIDATE_CFG=$(aws lambda get-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --qualifier "$CANDIDATE_VERSION" \
  --region "$AWS_REGION" \
  --output json)
python3 -c '
import json, sys
cfg = json.loads(sys.argv[1])
assert cfg["Runtime"] == "nodejs22.x", f"Unexpected runtime: {cfg[\"Runtime\"]}"
assert cfg["State"] == "Active", f"Candidate not Active: {cfg[\"State\"]}"
print(f"Verified v{cfg[\"Version\"]}: Runtime={cfg[\"Runtime\"]}, Memory={cfg[\"MemorySize\"]}MB, Timeout={cfg[\"Timeout\"]}s, State={cfg[\"State\"]}")
' "$CANDIDATE_CFG"

echo "=== 4. Shift ${CANARY_WEIGHT} (10%) Traffic to Candidate v${CANDIDATE_VERSION} / 90% Stable v${STABLE_VERSION} ==="
SHIFT_ALIAS_JSON=$(aws lambda update-alias \
  --function-name "$FUNCTION_NAME" \
  --name "$ALIAS_NAME" \
  --function-version "$STABLE_VERSION" \
  --routing-config "AdditionalVersionWeights={$CANDIDATE_VERSION=$CANARY_WEIGHT}" \
  --region "$AWS_REGION" \
  --output json)
echo "During-Canary Alias JSON: $SHIFT_ALIAS_JSON"

echo "=== 5. Execute ${SAMPLE_INVOCATIONS} Smoke Invocations Across ${FUNCTION_NAME}:${ALIAS_NAME} ==="
cat <<'EOF' > "$PAYLOAD_FILE"
{"httpMethod":"GET","requestContext":{"requestId":"custom-canary-check","authorizer":{"claims":{"sub":"canary-verifier","cognito:groups":"Admin"}}}}
EOF

INVOCATION_ERRORS=0
declare -A VERSION_COUNTS=()
for ((i=1; i<=SAMPLE_INVOCATIONS; i++)); do
  INV_META=$(aws lambda invoke \
    --function-name "${FUNCTION_NAME}:${ALIAS_NAME}" \
    --payload "file://${PAYLOAD_FILE}" \
    --cli-binary-format raw-in-base64-out \
    --region "$AWS_REGION" \
    "$OUT_FILE" \
    --output json)
  FN_ERR=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1]).get("FunctionError",""))' "$INV_META")
  if [[ -n "$FN_ERR" ]]; then
    echo "Invocation $i failed with FunctionError: $FN_ERR"
    INVOCATION_ERRORS=$((INVOCATION_ERRORS + 1))
  fi
  EXEC_VER=$(python3 -c '
import json
with open("'"$OUT_FILE"'") as f:
  resp = json.load(f)
body = json.loads(resp.get("body", "{}"))
print(body.get("analytics", {}).get("runtimeInfo", {}).get("functionVersion", "unknown"))
')
  VERSION_COUNTS["$EXEC_VER"]=$(( ${VERSION_COUNTS["$EXEC_VER"]:-0} + 1 ))
done

echo "Observed traffic distribution across ${SAMPLE_INVOCATIONS} invocations:"
for k in "${!VERSION_COUNTS[@]}"; do
  echo "  Version ${k}: ${VERSION_COUNTS[$k]} requests"
done

if [[ "$SIMULATE_ROLLBACK" == "true" ]]; then
  echo "=== 6. Controlled Rollback Simulation: Setting ${PRIMARY_ALARM} to ALARM ==="
  aws cloudwatch set-alarm-state \
    --alarm-name "$PRIMARY_ALARM" \
    --state-value ALARM \
    --state-reason "Controlled custom canary rollback verification" \
    --region "$AWS_REGION"
fi

echo "=== 7. Monitor CloudWatch Alarms (${OBSERVATION_SECONDS}s observation) ==="
sleep "$OBSERVATION_SECONDS"

ALARM_BREACH="false"
read -ra ALARM_ARR <<< "$ALARM_NAMES"
ALARMS_JSON=$(aws cloudwatch describe-alarms --alarm-names "${ALARM_ARR[@]}" --region "$AWS_REGION" --output json)
BREACHED_ALARMS=$(python3 -c '
import json, sys
data = json.loads(sys.argv[1])
for a in data.get("MetricAlarms", []):
    print(f"Alarm {a[\"AlarmName\"]}: {a[\"StateValue\"]}", file=sys.stderr)
breached = [a["AlarmName"] for a in data.get("MetricAlarms", []) if a.get("StateValue") == "ALARM"]
print(" ".join(breached))
' "$ALARMS_JSON")

if [[ -n "$BREACHED_ALARMS" ]] || [[ "$INVOCATION_ERRORS" -gt 0 ]]; then
  ALARM_BREACH="true"
  echo "ROLLBACK TRIGGERED: BreachedAlarms=[${BREACHED_ALARMS}] InvocationErrors=${INVOCATION_ERRORS}"
  ROLLBACK_JSON=$(aws lambda update-alias \
    --function-name "$FUNCTION_NAME" \
    --name "$ALIAS_NAME" \
    --function-version "$STABLE_VERSION" \
    --routing-config "AdditionalVersionWeights={}" \
    --region "$AWS_REGION" \
    --output json)
  echo "Rollback Alias Verification JSON: $ROLLBACK_JSON"

  # Double-check alias state explicitly
  VERIFY_ROLLBACK=$(aws lambda get-alias --function-name "$FUNCTION_NAME" --name "$ALIAS_NAME" --region "$AWS_REGION" --output json)
  python3 -c '
import json, sys
a = json.loads(sys.argv[1])
assert a["FunctionVersion"] == sys.argv[2], f"Expected v{sys.argv[2]}, got v{a[\"FunctionVersion\"]}"
assert not a.get("RoutingConfig", {}).get("AdditionalVersionWeights"), f"Unexpected traffic split left: {a.get(\"RoutingConfig\")}"
print(f"Verified 100% rollback to stable v{a[\"FunctionVersion\"]} (RoutingConfig cleared)")
' "$VERIFY_ROLLBACK" "$STABLE_VERSION"

  if [[ "$SIMULATE_ROLLBACK" == "true" ]]; then
    aws cloudwatch set-alarm-state \
      --alarm-name "$PRIMARY_ALARM" \
      --state-value OK \
      --state-reason "Rollback to v${STABLE_VERSION} verified; resetting alarm to OK" \
      --region "$AWS_REGION"
    PROMOTED="true" # already safely rolled back
    echo "Controlled rollback simulation PASSED cleanly."
    exit 0
  fi
  exit 1
fi

echo "=== 8. Promote Candidate v${CANDIDATE_VERSION} to 100% on ${FUNCTION_NAME}:${ALIAS_NAME} ==="
FINAL_ALIAS_JSON=$(aws lambda update-alias \
  --function-name "$FUNCTION_NAME" \
  --name "$ALIAS_NAME" \
  --function-version "$CANDIDATE_VERSION" \
  --routing-config "AdditionalVersionWeights={}" \
  --region "$AWS_REGION" \
  --output json)
PROMOTED="true"
echo "After-Promotion Alias JSON: $FINAL_ALIAS_JSON"
echo "Custom weighted-alias canary completed: v${STABLE_VERSION} -> 90/10 -> v${CANDIDATE_VERSION} (100%)."
