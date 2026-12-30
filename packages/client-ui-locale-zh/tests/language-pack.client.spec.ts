import { Context } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { expect, it } from 'vitest'
import { apply } from '../src/client/index.ts'

it('uses reviewed terminology, preserves parameters and falls back to the original dictionaries', async () => {
  const ctx = new Context()
  const locale = new LocaleRuntime(ctx)
  ctx.provide('locale', locale)
  const removeChinese = locale.register('conversation', 'zh', {
    'tool.title.subagent': '创建子智能体',
    'input.send': '发送消息',
  })
  const removeEnglish = locale.register('conversation', 'en', {
    'tool.title.subagent': 'Create subagent',
    'input.stop': 'Stop generation',
  })
  const child = await ctx.plugin({ name: 'reviewed-chinese', apply }).await()
  const t = locale.bind('conversation')
  locale.setLocale('zh-CN')
  expect(t('tool.title.subagent')).toBe('创建子代理')
  expect(t('detail.subagents.count.other', { count: 3 })).toBe('3 个子代理')
  expect(t('input.send')).toBe('发送消息')
  expect(t('input.stop')).toBe('Stop generation')
  expect(locale.bind('connectors')('form.authToken')).toBe('Bearer Token')
  expect(locale.bind('skill')('row.title')).toBe('加载 Skills')
  expect(locale.bind('worktreeUi')('worktree.label')).toBe('新建 Worktree')
  expect(locale.bind('reference')('section.subagents')).toBe('子代理')
  expect(locale.bind('schedule.manager')('relative.overdue', { value: 3, unit: '分钟' })).toBe('已超过计划时间 3分钟')
  locale.setLocale('en')
  expect(t('tool.title.subagent')).toBe('Create subagent')
  await child.dispose()
  expect(locale.getLocale().locales.some(row => row.id === 'zh-CN')).toBe(false)
  locale.setLocale('zh')
  expect(t('tool.title.subagent')).toBe('创建子智能体')
  removeChinese()
  removeEnglish()
  await ctx.fiber.dispose()
})
