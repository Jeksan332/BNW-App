# EQ DSP BMW M 0.0.54 — Lyrics integration

SDK-free source release for ID7 and ID8, based on the exact public 0.0.53. Adds a lazy foreground-only Lyrics controller and display lifecycle. The controller handles track changes, cancellation, verified playback position and authorization. The current stock MGU app context has no integrated live lyrics provider; the page remains unavailable without a trusted provider. Actual Android Auto/CarPlay metadata and licensed lyric feeds remain unverified/unconnected, and lyrics only render while verified stationary. M Spectrum remains a decorative labeled DEMO, not actual audio. No native 0.0.54 hardware test has been performed. Startup, manifest, permissions and EQ/DSP controls are unchanged. Existing releases retained.

Node 8.16.2 with public linker and synthetic SDK: 136/136 lifecycle, 48/48 Settings, 19/19 Lyrics foreground integration and 18/18 EQ UI checks. These are software-model results, not native MGU acceptance.

Reproduce: `python3 build.py /path/to/getproger_eq_config@0.0.53.tgz getproger_eq_config@0.0.54.tgz`.
