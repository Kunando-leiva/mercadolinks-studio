'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function buildVoiceNarrative(');
const end = source.indexOf('function splitVoiceNarrative(', start);
assert.ok(start >= 0 && end > start, 'El motor narrativo debe estar presente en app.js');
const countWords = value => String(value || '').trim().split(/\\s+/).filter(Boolean).length;
const buildVoiceNarrative = new Function('countVoiceWords', source.slice(start, end) + '\\nreturn buildVoiceNarrative;')(countWords);

test('cada guion de plantilla respeta el rango de 55 a 75 palabras', () => {
  for (let seed = 0; seed < 9; seed++) {
    const result = buildVoiceNarrative('Aspiradora inalámbrica', seed, { category: 'Electrodomésticos' });
    assert.ok(result.wordCount >= 55, result.angle + ': quedó por debajo de 55 palabras (' + result.wordCount + ')');
    assert.ok(result.wordCount <= 75, result.angle + ': superó 75 palabras (' + result.wordCount + ')');
  }
});

test('la selección rota estructuras narrativas reales, no solo aperturas', () => {
  const used = [];
  const angles = new Set();
  for (let seed = 0; seed < 8; seed++) {
    const result = buildVoiceNarrative('Aspiradora inalámbrica', seed, {
      category: 'Electrodomésticos',
      previousScripts: used
    });
    angles.add(result.angle);
    used.push(result.text);
  }
  assert.equal(angles.size, 8);
});

test('evita guiones demasiado parecidos a los ya generados en la semana', () => {
  const first = buildVoiceNarrative('Aspiradora inalámbrica', 0, { category: 'Electrodomésticos' });
  const next = buildVoiceNarrative('Auriculares Bluetooth', 0, {
    category: 'Tecnología',
    previousScripts: [first.text]
  });
  assert.notEqual(next.angle, first.angle);
  assert.ok(next.similarity < 0.2, 'Similitud inesperadamente alta: ' + next.similarity);
});

test('no inventa especificaciones, prestaciones ni cifras del producto', () => {
  const result = buildVoiceNarrative('Aspiradora inalámbrica', 3, { category: 'Electrodomésticos' });
  assert.doesNotMatch(result.text, /\\b(1200|2000|watts?|litros?|horas de autonomía|impermeable|bluetooth 5\\.\\d)\\b/i);
  assert.match(result.text, /Aspiradora inalámbrica/i);
});

test('adapta la situación al contexto de la categoría', () => {
  const pet = buildVoiceNarrative('Comedero para perros', 0, { category: 'Mascotas' });
  const tech = buildVoiceNarrative('Auriculares', 0, { category: 'Tecnología' });
  assert.match(pet.text, /compañero de cuatro patas/i);
  assert.match(tech.text, /dispositivos/i);
});
