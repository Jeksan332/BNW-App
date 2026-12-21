'use strict';
const assert = require('assert');
const fonts = require('../kit/runtime/fonts');
const {Recorder} = require('../kit/runtime/record');
const {Canvas} = require('../kit/runtime/canvas');
const sample = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ';
const text = sample + sample.toLowerCase() + '0123456789 +−-/·✓…';
for (const size of [20,24,32,44,60]) {
    const font = fonts.get('eqwide',size,text);
    assert.strictEqual(font.family,'eqwide');
    assert.strictEqual(font.alpha.length,font.atlasW*font.atlasH);
    for (const ch of text) {
        const [x,y,w,h,,,advance] = font.glyphs[ch.codePointAt(0)];
        assert(advance>0 && x+w<=font.atlasW && y+h<=font.atlasH,ch);
        if (ch!==' ') assert(w>0 && h>0,ch);
    }
}
for(const r of [new Canvas(1600,520),new Recorder(1600,520,{textScale:1.419})]){
    const width=(label,size)=>r.textWidth(label,size,{font:'eqwide'});
    assert(width('ОБЪЁМНЫЙ ЗВУК',29)<400);
    assert(width('НАЗАД',20)<100);
    assert(width('10 кГц',30)+width('+10',38)<250);
    assert(width('Штатное управление объёмным звуком недоступно',30)<1240);
}
