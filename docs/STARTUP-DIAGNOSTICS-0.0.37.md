# EQ DSP BMW M 0.0.37: local startup diagnostics
The owner reported 0.36 still does not launch on the real ID8. The 0.37 diagnostic-only release does not claim to fix launch. The goal is to make the failing stage observable through the existing MGU Store Save logs archive without modifying the Store, changing network settings, or exporting the app's complete log.

- The entry records boot start before resolving the local SDK; verifies SDK exports; records whether app-runtime module evaluation returned. Runtime reports the existing phase transitions, refusals and start exceptions. Private app log remains available to the owner.
- Each process emits at most 32 allowlisted stage records with PID/sequence, an allowlisted error type/code and optional relative JavaScript location only, no raw error text, token, VIN, audio, settings, network address, or data upload. The app attempts fixed-path local logger, asynchronously and without a shell; no need to change permissions. If missing/denied/timeout, stderr and private file logging continue. Native logger access and journal capture are not confirmed on MGU.
- A failure before the manager executes app.js cannot be traced by app code. No auto-start or install hook. No automatic email or external endpoint.
- On a parked car after a single launch attempt, use MGU Store → Save logs. Look for EQCF 0.0.37 pid=... seq=... then last phase. If logger itself is blocked or entry never executes, still need the private log or authorized read-only local diagnostics.
- Empty/no logger/denied logger, serialized rate-limited messages, exception redaction, bounded command timeout and no-shell checks passed. Node 8.9.4: exact 0.36 and 0.37 both 58/58 A/B regressions; generated local SDK module via actual public 0.8.57 and 0.8.58 linkers with synthetic donor, 120/120 runtime checks including journal markers; 31/31 JS syntax. 78 files unchanged byte-for-byte; audio/UI/layout/permission/manifest unchanged. Public package SDK-free, reproducible twice. Physical test still required.

Base SHA256 a18b5e3bd42786c4fcea699406fc6973a788222501ffb9e2b02f9bb56352d400; 0.37 SHA256 be75cf420ae6cd9e661c390a250de24c51979fc536bb8e15c56223557d074a26.

Build: `python3 public-release/build37.py --base getproger_eq_config@0.0.36.tgz --out out37`.
Test: `node public-release/test-diagnostics37.js`, `python3 public-release/test37.py --base getproger_eq_config@0.0.36.tgz --candidate out37/getproger_eq_config@0.0.37.tgz --node /path/to/node8 --out ab.json`.
