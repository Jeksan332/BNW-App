# EQ DSP BMW M 0.0.52 — UI controls

Based on pinned 0.0.51. Adds large touch/rotary bass and treble controls, live MainSink volume readback, separate Stereo/Harman views. In Stereo, seven-band EQ controls are hidden and profile/reset does not write those bands. Volume readback is not a percentage or a write control. Spectrum preferences are unchanged; actual AA/CP audio feed and cluster output are not verified.

Startup manifest, SDK handoff, audio binding, permissions, and renderer are byte-identical to 0.0.51. 0.0.51 visually opened on the owner's ID8, and the owner confirmed bass adjustment. This 0.0.52 build was verified in Node 8.16.2 against a synthetic SDK fixture and public linker (136 lifecycle, 48 settings, 237 geometry/gesture, 14 mock audio integration checks); not yet validated in the vehicle. No OEM SDK or proprietary firmware included.

Reproduce the exact published source package: download `getproger_eq_config@0.0.51.tgz` from the catalog release, verify SHA in `manifest.json`, run `python3 build.py <baseline.tgz> <output.tgz>`. The overlay contains the changed source files, and `manifest.json` pins every archive entry and the published package hash.
