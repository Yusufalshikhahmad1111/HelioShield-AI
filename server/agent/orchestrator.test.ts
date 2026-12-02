import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQueryIntent } from './orchestrator';

test('parseQueryIntent detects Arabic drone query in Aleppo', () => {
  const res = parseQueryIntent('هل الجو الفضائي آمن لطيران درون تصوير مساحي في حلب اليوم؟');
  assert.equal(res.detectedLanguage, 'ar');
  assert.equal(res.detectedDomain, 'drone');
  assert.equal(res.cityQuery, 'Aleppo');
});

test('parseQueryIntent detects Arabic RTK agriculture query in Iowa', () => {
  const res = parseQueryIntent('هل ستتأثر جرارات RTK-GPS في ولاية آيوا خلال 72 ساعة؟');
  assert.equal(res.detectedLanguage, 'ar');
  assert.equal(res.detectedDomain, 'agriculture_rtk');
  assert.equal(res.cityQuery, 'Des Moines, Iowa');
});

test('parseQueryIntent detects English aurora query in Oslo', () => {
  const res = parseQueryIntent('Can I see the aurora tonight in Oslo?');
  assert.equal(res.detectedLanguage, 'en');
  assert.equal(res.detectedDomain, 'aurora');
  assert.equal(res.cityQuery, 'Oslo');
});

test('parseQueryIntent detects HF radio query in Riyadh', () => {
  const res = parseQueryIntent('Check HF radio blackout status in Riyadh now');
  assert.equal(res.detectedLanguage, 'en');
  assert.equal(res.detectedDomain, 'hf_radio');
  assert.equal(res.cityQuery, 'Riyadh');
});
