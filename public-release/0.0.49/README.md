# EQ DSP BMW M 0.0.49

SDK-free deterministic release overlay on the published 0.0.45 archive. Download the exact base from `manifest.json`; run `python3 build.py /path/to/getproger_eq_config@0.0.45.tgz out`. The builder verifies every input and output digest and writes the package plus catalog assets. No proprietary SDK or firmware is distributed. The MGU Store links the SDK from its authorized local donor.

The release fixes a reproduced split-context SDK handoff failure with a one-shot CommonJS bridge; incorporates bounded diagnostics, independent display settings, optimized and smoothed preview. 136/136 lifecycle model cases, 768 settings assertions, 12 handoff unit checks, 50 diagnostic cases plus 10 baseline cases, 53 spectrum checks, 42 JavaScript parse checks. These are model tests, not native MGU evidence. Real MGU21 launch, audio spectrum from Android Auto/CarPlay and cluster output are still unverified.

Prior package IDs, manifest/permissions, third-party notices and licenses preserved.
