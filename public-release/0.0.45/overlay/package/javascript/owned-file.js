'use strict';
// A direct own-app FS error may report only exact build-time reviewed package keys.
// Output is a constant from this map, never constructed from raw error data.
const path = require('path');
const root = path.resolve(__dirname, '..');
const known = Object.create(null);
const labels = [
  "source/package.json", "javascript/package.json", "source/source/package.json",
  "source/config/base.json", "javascript/config/base.json", "config/default.json", "config/production.json",
  "source/javascript/runnerConfig.json", "javascript/javascript/runnerConfig.json",
  "javascript/node_modules/oap-sdk/package.json",
  "config/base.json",
  "javascript/app-runtime.js",
  "javascript/app.js",
  "javascript/appearance.js",
  "javascript/audio.js",
  "javascript/build.json",
  "javascript/controls.js",
  "javascript/diagnostic-detail.js",
  "javascript/diagnostic-tail.js",
  "javascript/diagnostics.js",
  "javascript/someip-interface-detail.js",
  "javascript/extra-presets.js",
  "javascript/kit/app-spec.json",
  "javascript/kit/canvas.js",
  "javascript/kit/credits.js",
  "javascript/kit/display.js",
  "javascript/kit/fonts.js",
  "javascript/kit/fonts/bold.json",
  "javascript/kit/fonts/cyrillic.json",
  "javascript/kit/fonts/gear.json",
  "javascript/kit/fonts/label.json",
  "javascript/kit/fonts/light.json",
  "javascript/kit/fonts/num.json",
  "javascript/kit/gauges.js",
  "javascript/kit/hmi-text.js",
  "javascript/kit/i18n.js",
  "javascript/kit/locale.json",
  "javascript/kit/mgu.js",
  "javascript/kit/record.js",
  "javascript/kit/renderd.js",
  "javascript/kit/sheet.js",
  "javascript/kit/signals.js",
  "javascript/kit/text-layout.js",
  "javascript/kit/themes.js",
  "javascript/m-style.js",
  "javascript/model.js",
  "javascript/observed-controls.js",
  "javascript/owned-file.js",
  "javascript/preset-data.js",
  "javascript/presets.js",
  "javascript/profile-model.js",
  "javascript/profile-store.js",
  "javascript/runner.js",
  "javascript/runnerConfig.json",
  "javascript/storage.js",
  "javascript/tabs.js",
  "javascript/view.js",
  "manifest.json",
  "node_modules/oap-sdk/package.json",
  "npm-shrinkwrap.json",
  "package.json",
  "permissions.json",
  "rhmiData/application.json",
  "rhmiData/uiDescriptions/ID7/application.xml",
  "rhmiData/uiDescriptions/ID7/uiDescription.json",
  "rhmiData/uiDescriptions/ID8/application.xml",
  "rhmiData/uiDescriptions/ID8/uiDescription.json",
  "rhmiData/variantGroups/Common/images/getproger_eq_config_icon.png",
  "rhmiData/variantGroups/Common/texts/ar_AE.json",
  "rhmiData/variantGroups/Common/texts/cs_CZ.json",
  "rhmiData/variantGroups/Common/texts/da_DK.json",
  "rhmiData/variantGroups/Common/texts/de_DE.json",
  "rhmiData/variantGroups/Common/texts/el_GR.json",
  "rhmiData/variantGroups/Common/texts/en_GB.json",
  "rhmiData/variantGroups/Common/texts/en_US.json",
  "rhmiData/variantGroups/Common/texts/es_ES.json",
  "rhmiData/variantGroups/Common/texts/fi_FI.json",
  "rhmiData/variantGroups/Common/texts/fr_FR.json",
  "rhmiData/variantGroups/Common/texts/he_IL.json",
  "rhmiData/variantGroups/Common/texts/hu_HU.json",
  "rhmiData/variantGroups/Common/texts/id_ID.json",
  "rhmiData/variantGroups/Common/texts/it_IT.json",
  "rhmiData/variantGroups/Common/texts/ja_JP.json",
  "rhmiData/variantGroups/Common/texts/ko_KR.json",
  "rhmiData/variantGroups/Common/texts/nb_NO.json",
  "rhmiData/variantGroups/Common/texts/nl_NL.json",
  "rhmiData/variantGroups/Common/texts/no_NO.json",
  "rhmiData/variantGroups/Common/texts/pl_PL.json",
  "rhmiData/variantGroups/Common/texts/pt_BR.json",
  "rhmiData/variantGroups/Common/texts/pt_PT.json",
  "rhmiData/variantGroups/Common/texts/ro_RO.json",
  "rhmiData/variantGroups/Common/texts/ru_RU.json",
  "rhmiData/variantGroups/Common/texts/sk_SK.json",
  "rhmiData/variantGroups/Common/texts/sl_SI.json",
  "rhmiData/variantGroups/Common/texts/sv_SE.json",
  "rhmiData/variantGroups/Common/texts/th_TH.json",
  "rhmiData/variantGroups/Common/texts/tr_TR.json",
  "rhmiData/variantGroups/Common/texts/uk_UA.json",
  "rhmiData/variantGroups/Common/texts/vi_VN.json",
  "rhmiData/variantGroups/Common/texts/zh_CN.json",
  "rhmiData/variantGroups/Common/texts/zh_TW.json"
];
labels.forEach(function (name) { known[name] = name; });
function ownedFile(raw) {
 if (typeof raw !== 'string') return '';
 const re = /(?:open|stat|access|readlink|lstat|scandir)\s+(['"])([^'"\r\n]{1,512})\1/gi;
 let match, unknown = false;
 while ((match = re.exec(raw.slice(0,12000))) !== null) {
  const full = match[2];
  if (full.indexOf(root + '/') !== 0 || path.resolve(full) !== full) continue;
  const rel = full.slice(root.length + 1);
  if (!rel || !/^[A-Za-z0-9._/-]{1,160}$/.test(rel)) continue;
  if (Object.prototype.hasOwnProperty.call(known,rel)) return known[rel];
  unknown = true;
 }
 return unknown ? 'OWN_SOURCE_OTHER' : '';
}
function knownJs(name){return typeof name === 'string' && (Object.prototype.hasOwnProperty.call(known,'javascript/'+name) || Object.prototype.hasOwnProperty.call(known,'javascript/kit/'+name));}
module.exports = {ownedFile:ownedFile, knownJs:knownJs};
