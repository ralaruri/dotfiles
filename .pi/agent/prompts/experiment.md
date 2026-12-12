---
description: Test a hypothesis locally with representative data
argument-hint: "[question]"
---
Investigate ${@:-the current hypothesis} empirically. Define the metric, baseline and correctness checks. Inspect available resources. Use a temporary directory and, where useful, a disposable local container with explicit CPU and memory limits, bounded data volume and runtime, and no public ports. Use synthetic data, never live services. Start small, then scale toward the requested workload if feasible. Verify outcomes including unaffected data. Clean up your own resources even on failure. Report actual scale, versions, measurements, caveats and a recommendation. If blocked, say what wasn't tested. Don't change the product code.
