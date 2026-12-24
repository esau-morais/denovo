#!/bin/sh
exec jq -c '
  if (.tool_input.subagent_type // "") | IN("Explore", "Plan", "read-only-reviewer", "web-fetch")
  then empty
  else {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Start a linked T3 thread for this instead"
    }
  }
  end
'
