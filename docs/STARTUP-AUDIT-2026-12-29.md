# 0.0.36 startup audit (2026-12-29)

Reference: [Boost 0.3.0 source](https://github.com/basckak/boost/tree/83a583b1ac9421be47cbc826b6244df33576c47f), hardware launch confirmed by owner on the same ID8 MGU21 x86. Historical EQ 0.0.13 was also reported working on that head unit. EQ 0.0.35 failed to open although correctly installed. Actual physical .36 launch remains unverified.

## Differences
- Boost branch builds its own ordinary CommonJS entry javascript/app.js using a locally generated oap-sdk module. EQ .35 uses a linked Browserify bundle, a donor-provided runner and a private Node Module._load bridge; the actual installer copied the stock diagnostic application's entry. Owner's archive confirms repeated launches and no live EQ process at snapshot; it contains filesystem EACCES on system symlinks and heavy DLT message loss, not an actual JS stack. Neither symlink occurs in EQ source, so no proven causal chain. No system permission or device changes.
- Older EQ .30 already used the direct module layout but had empty ACL and older lifecycle logic; .36 preserves .35 lifecycle guards and ACL. This is a new combination, not a rollback or claim of confirmed operation.
- Boost uses MainApp startReason rather than a separate current visibility reason when replaying the legitimate cold-entry request. EQ .35 conflated these independent values. Reproduced four distinct mode cases per HMI: valid foreground lost to another visibility snapshot; valid foreground lost to CONFIG_STATE snapshot; background wrongly opens on foreground snapshot; screenless background wrongly waits for RHMI. .36 bases launch classification on the actual startReason; real own entry-point events still need current authorization and existing cancellation, denial and deadline checks.
- No changes to app identity, UI layout/resources, audio operation permissions, profiles, or other vehicle services. No SDK code shipped. Direct module mode is explicitly supported by [MGU Store publishing guide](https://github.com/robertnisipeanu/mgu-store/blob/ba9ff4ec1cdb08e773c54020e2a910d1c54278f8/docs/PUBLISHING.md#1-releases) and mgu-deploy 0.8.57.

## QA
Exact .35 archive SHA 4c2fce4be0d69eb85d4c42c077ecea12aaf41ef904e61e541c7de1e4964a5ad9, .36 SHA a18b5e3bd42786c4fcea699406fc6973a788222501ffb9e2b02f9bb56352d400. Clean builds byte-identical; 78 existing files exact, 6 changed (2 metadata, RHMI application version, app-spec version, view version and kit startup/SDK import), one new app.js. No old mgu-app.json/bridge in normal release layout. Manifest and permissions byte-identical.

- Exact old/new archive A/B on Node 8.9.4 using the actual ID7/ID8 descriptors: .35 50/58 and .36 58/58; four paired defects reproduced on both HMI modes.
- Actual public linker preparePackage() 0.8.57 and 0.8.58, synthetic SDK module (no BMW proprietary code) and exact .36 candidate, Node 8.9.4 runtime: 60/60 each = 120/120. All test fixture scenarios show no unexpected audio write, no foreign entry open; all authorized launch/denial regression checks pass.
- 30/30 candidate JavaScript syntax checks under Node 8.9.4. Native BMW MainApp/SDK/vehicle not present in tests. No claim that these results alone resolve physical startup.

Build: `python3 public-release/build36.py --base getproger_eq_config@0.0.35.tgz --out out36`.
A/B: `python3 public-release/test36.py --base getproger_eq_config@0.0.35.tgz --candidate out36/getproger_eq_config@0.0.36.tgz --node /path/to/node8 --out ab.json`.
