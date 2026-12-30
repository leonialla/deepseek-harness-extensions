import { expect, it } from 'vitest'
import { validatePrediction } from '../src/prediction-output.ts'

it.each([
  '为什么针对不同目标采用不同策略？',
  'Please explain how retries work.',
  '可以列出这次修改的文件吗？',
  'Run the tests.',
])('returns the whole next message: %s', (suggestion) => {
  expect(validatePrediction(JSON.stringify({ suggestion }))).toEqual({ suggestion })
})

it('accepts formatting whitespace around JSON without cutting a response at its first line', () => {
  expect(validatePrediction(' \n{\n  "suggestion": "Please run the tests."\n}\n')).toEqual({ suggestion: 'Please run the tests.' })
})

it.each([
  ['为什么针对不同目标', 'unfinished'],
  ['为什么针对不同目标，', 'unfinished'],
  ['为什么针对\n不同目标分类处理？', 'format'],
  ['建议：\n检查日志。', 'format'],
  ['```检查日志。```', 'format'],
  ['- 检查日志。', 'format'],
  ['如何排查这个问题…', 'unfinished'],
  [null, 'empty'],
  ['', 'empty'],
])('suppresses malformed or unfinished messages: %s', (suggestion, suppression) => {
  expect(validatePrediction(JSON.stringify({ suggestion }))).toEqual({ suggestion: '', suppression })
})

it.each([
  '为什么针对特定目标分类处理？',
  '{"suggestion":"incomplete',
  '"Please continue."',
  '{"suggestion":42}',
  '{"suggestion":"Continue.","send":true}',
])('rejects responses outside the prediction protocol: %s', (response) => {
  expect(validatePrediction(response)).toEqual({ suggestion: '', suppression: 'format' })
})
