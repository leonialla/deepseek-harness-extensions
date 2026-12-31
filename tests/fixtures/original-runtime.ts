/** Keyless acceptance plugin loaded by the installed original application, with its own SDK peers. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import type { AgentHandle } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-agent-team'
import type { GenerateOptions, LlmResolvedModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-sandbox-policy'
import type { PromptAssembly } from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tool-todo'
import type { ToolDefinition, ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import type {} from '@deepseek-ai/dsh-workspace'
import type {} from '../../packages/client-ui-agent-preset/src/index.ts'
import type {} from '../../packages/client-ui-managed-workspace/src/index.ts'
import type {} from '../../packages/interactions/src/index.ts'
import { once } from 'node:events'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, dirname, join } from 'node:path'
import process from 'node:process'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import { createSystemMessage, createUserMessage, LlmAdapter, ReasoningEffortId, ToolCallId } from '@deepseek-ai/dsh-llm'
import { setSandboxMode } from '@deepseek-ai/dsh-sandbox-policy'
import { SessionId } from '@deepseek-ai/dsh-session'
import { setApprovalPolicy } from '@deepseek-ai/dsh-user-approval'
import { zh as managedWorkspaceChinese, en as managedWorkspaceEnglish } from '../../packages/client-ui-managed-workspace/src/locales.ts'

export const inject = [
  'agents',
  'agentPresets',
  'agentTeams',
  'subagents',
  'systemPrompt',
  'interactions',
  'sessions',
  'sessionPersistence',
  'sessionController',
  'sandboxPolicy',
  'loader',
  'llm',
  'tools',
  'extensionModes',
  'settings',
  'workspaceRegistry',
  'managedWorkspace',
  'workingDirectory',
]

/** @param ctx - Installed original runtime. @returns Observed runtime facts without sending any model requests. */
async function qualify(ctx: Context): Promise<object> {
  const handles: AgentHandle[] = []
  try {
    await ctx.loader.await()
    const workspace = await ctx.workspaceRegistry.create(process.env.DSH_HOME!, 'Extension acceptance workspace')
    const roster = await ctx.agentPresets.list()
    const modes = [
      'standard',
      'security',
      'reverse',
      'writing',
      'ptc',
      'cordis',
      'chat',
      'minimal',
    ]
    const promptConditions: Record<string, { off: boolean, on: boolean, plan: boolean, toolsScoped: boolean, knowledgeScoped: boolean, offAgain: boolean }> = {}
    for (const id of modes) {
      const row = roster.find(row => row.id === id)
      if (!row || row.broken !== undefined) {
        const entries = [
          ...ctx.loader.entries(),
        ].filter(entry => entry.options.name === '@dsh-extensions/configuration').map(entry => ({
          id: entry.id,
          config: entry.options.config as object,
          state: entry.fiber?.state,
        }))
        throw new Error(`Mode ${id} is unavailable: ${JSON.stringify({ row, roster, entries })}`)
      }
      const handle = await ctx.agents.create({
        sessionId: SessionId(`acceptance-${id}`),
        meta: { cwd: process.env.DSH_HOME!, agentPreset: id },
        setup: async (scope) => {
          installModelSelection(scope)
          await ctx.agentPresets.mount(scope, id)
        },
      })
      handles.push(handle)
      await workspace.attachSession(handle.agent.id)
      const assemble = async (): Promise<PromptAssembly> => ctx.systemPrompt.assemble({
        agent: handle.agent,
        scope: handle.agent,
        session: handle.agent.session,
        modelSelection: { provider: 'context-fixture', model: 'fixture' },
      })
      const identity = async (): Promise<string> => (await assemble()).contexts.find(context => context.name === 'subagent:identity')?.text ?? ''
      await ctx.agentTeams.setEnabled(handle.agent, false)
      const off = (await identity()) === '' && (await assemble()).sections.filter(section => ['tool:subagent', 'team:policy'].includes(section.name)).every(section => section.text === '')
      await ctx.agentTeams.setEnabled(handle.agent, true)
      const on = ['writing', 'chat', 'minimal'].includes(id)
        ? (await identity()) === ''
        : (await identity()).includes('Your name is "lead"')
      const controller = ctx.agentPresets.serviceFor(handle.agent, 'planMode')
      let plan = true
      if (controller !== undefined) {
        controller.set(handle.agent, true)
        const planning = await ctx.systemPrompt.assemble({
          agent: handle.agent,
          scope: handle.agent,
          session: handle.agent.session,
          modelSelection: { provider: 'context-fixture', model: 'fixture' },
        })
        plan = planning.sections.filter(section => ['tool:subagent', 'team:policy'].includes(section.name)).every(section => section.text === '')
        controller.set(handle.agent, false)
      }
      await ctx.agentTeams.setEnabled(handle.agent, false)
      const visibleTool = (name: string): ToolDefinition | undefined => ctx.tools.get(name, handle.agent)
        ?? (ctx.tools.get('run_code', handle.agent) === undefined
          ? undefined
          : ctx.tools.getRegistration(name, handle.agent))
      const sections = (await assemble()).sections
      const protection = sections.find(section => section.name === 'prompt-append:safety/destructive-operations')
      if (!sections.some(section => section.complete === true)
        && (protection === undefined || !protection.text.startsWith('## Destructive operations') || /\p{Script=Han}/u.test(protection.text))) {
        throw new Error(`Mode ${id} did not assemble the English built-in workspace protection`)
      }
      const toolsScoped = [
        ['bash', 'tool:bash'],
        ['pwsh', 'tool:pwsh'],
        ['web_search', 'tool:web_search'],
        ['web_fetch', 'tool:web_fetch'],
        ['rea_identify_header', 'rea:file-identification'],
      ].every(([tool, section]) => sections.some(row => row.name === section && row.text !== '') === (!sections.some(row => row.complete === true) && visibleTool(tool!) !== undefined))
      const knowledgeScoped = ['kb_search', 'kb_read'].every(name => (ctx.tools.getRegistration(name, handle.agent) !== undefined) === (id === 'reverse'))
        && [
          'pat_search',
          'pat_read',
          'security_ref_search',
          'security_ref_read',
        ].every(name => (ctx.tools.getRegistration(name, handle.agent) !== undefined) === (id === 'security'))
      promptConditions[id] = {
        off,
        on,
        plan,
        toolsScoped,
        knowledgeScoped,
        offAgain: (await identity()) === '',
      }
      if (id === 'standard') {
        handle.agent.session.append('turn/start', { turn: 1 })
        handle.agent.session.append('step/start', { turn: 1, step: 1 })
        handle.agent.session.append('system/message', {
          turn: 1,
          step: 1,
          message: createSystemMessage(''),
        }, { surfaceOp: 'append' })
        handle.agent.session.append('step/end', { turn: 1, step: 1 })
        handle.agent.session.append('user/message', createUserMessage({
          source: { kind: 'user' },
          content: [
            { type: 'text', text: 'Extension layout verification' },
          ],
        }), { surfaceOp: 'append' })
        handle.agent.session.append('todo/write', {
          todos: [
            { content: 'Inspect extension settings', status: 'completed' },
            { content: 'Verify layout and scrolling', status: 'in_progress' },
            { content: 'Complete original-runtime acceptance', status: 'pending' },
          ],
        })
        handle.agent.session.append('turn/end', {
          turn: 1,
          reason: { kind: 'completed' },
        })
      }
      if (!await ctx.sessions.flush(handle.agent.session))
        throw new Error(`Mode ${id} did not persist`)
    }
    class ContextAdapter extends LlmAdapter {
      override async* stream(): AsyncIterable<StreamChunk> {
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield {
          type: 'block-end',
          index: 0,
          block: { type: 'text', text: 'Acknowledged.' },
        }
        yield {
          type: 'finish',
          reason: { kind: 'stop' },
        }
      }
    }
    ctx.llm.registerAdapter(['context-fixture'], new ContextAdapter())
    const probe = await ctx.agents.create({
      sessionId: SessionId('acceptance-context-replay'),
      agentOptions: { provider: 'context-fixture', model: 'fixture' },
      meta: { cwd: process.env.DSH_HOME!, agentPreset: 'standard' },
      setup: async (scope) => {
        installModelSelection(scope)
        await ctx.agentPresets.mount(scope, 'standard')
      },
    })
    handles.push(probe)
    await workspace.attachSession(probe.agent.id)
    const identitySnapshots = (agent: typeof probe.agent): boolean[] => agent.session.snapshotEvents().flatMap(event =>
      event.type === 'user/message' && event.data.source.kind === 'runtime-context' && event.data.source.form === 'snapshot'
        ? [
            event.data.source.sections.some(section => section.name === 'subagent:identity' && section.text.includes('"lead"')),
          ]
        : [])
    const sendProbe = async (agent: typeof probe.agent): Promise<void> => {
      agent.followup(createUserMessage({
        source: { kind: 'user' },
        content: [
          { type: 'text', text: 'Acknowledge this fixture.' },
        ],
      }))
      await agent.whenIdle()
    }
    await ctx.agentTeams.setEnabled(probe.agent, true)
    await sendProbe(probe.agent)
    const enabledIdentity = identitySnapshots(probe.agent).at(-1) === true
    await ctx.agentTeams.setEnabled(probe.agent, false)
    // Close with a previously admitted identity and a newer disabled selection.
    await probe.dispose()
    const replay = await ctx.sessionController.resolveAgent(probe.agent.id)
    if ('error' in replay)
      throw replay.error
    await sendProbe(replay.agent)
    const disabledAfterRestore = identitySnapshots(replay.agent).at(-1) === false
    const primary = handles[0]!
    await primary.dispose()
    const restored = await ctx.sessionController.resolveAgent(primary.agent.id)
    if ('error' in restored)
      throw restored.error
    const parent = restored.agent
    const signal = new AbortController().signal
    setSandboxMode(parent.session, 'danger-full-access')
    setApprovalPolicy(parent.session, 'never')
    let toolSequence = 0
    const runTool = async (name: string, args: object, agent = parent): Promise<ToolExecutionResult> => {
      const output = await ctx.tools.execute({
        agent,
        signal,
        calls: [
          {
            type: 'tool-call',
            id: ToolCallId(`rtk-acceptance-${++toolSequence}`),
            name,
            arguments: JSON.stringify(args),
          },
        ],
      })
      const result = output.results[0]?.result
      if (result === undefined || result.isError)
        throw new Error(`Native ${name} failed: ${JSON.stringify(result)}`)
      return result
    }
    const text = (result: ToolExecutionResult): string => result.content.flatMap(block => block.type === 'text'
      ? [block.text]
      : []).join('\n')
    setApprovalPolicy(replay.agent.session, 'never')
    setSandboxMode(replay.agent.session, 'danger-full-access')
    await runTool('subagent', {
      description: 'Exercise delegated fixture',
      prompt: 'Acknowledge this fixture.',
      name: 'probe-helper',
    }, replay.agent)
    await ctx.subagents.waitForTreeWork(replay.agent)
    const discovered = await runTool('list_agents', {}, replay.agent)
    const discovery = text(discovered).includes('probe-helper')
    await runTool('send_message', { agent: 'probe-helper', message: 'Acknowledge this follow-up fixture.' }, replay.agent)
    await ctx.subagents.waitForTreeWork(replay.agent)
    await ctx.agentTeams.setEnabled(replay.agent, true)
    const taskCreated = await runTool('team_task_create', { subject: 'Fixture task', description: 'Exercise the shared task workflow.' }, replay.agent)
    const task = taskCreated.value
    if (task === null || typeof task !== 'object' || Array.isArray(task) || typeof task.id !== 'string' || typeof task.revision !== 'number')
      throw new Error('Task creation returned an invalid task')
    await runTool('team_task_get', { task_id: task.id }, replay.agent)
    const listed = await runTool('team_task_list', {}, replay.agent)
    const claimed = await runTool('team_task_update', { task_id: task.id, expected_revision: task.revision, action: 'claim' }, replay.agent)
    const claim = claimed.value
    if (claim === null || typeof claim !== 'object' || Array.isArray(claim) || typeof claim.revision !== 'number')
      throw new Error('Task claim returned an invalid task')
    const completed = await runTool('team_task_update', { task_id: task.id, expected_revision: claim.revision, action: 'complete' }, replay.agent)
    const collaborationTools = { discovery, tasks: text(listed).includes(task.id) && text(completed).includes('completed') }
    await ctx.agentTeams.setEnabled(replay.agent, false)
    const line = 'rtk acceptance progress line with all original bytes retained'
    const command = `for i in {1..100}; do printf '%s\n' '${line}'; done; printf '%s\n' 'fixture-finished'`
    const original = `${`${line}\n`.repeat(100)}fixture-finished\n`
    const compressed = await runTool('bash', { command })
    const locator = /original: ([^;\n]+);/u.exec(text(compressed))?.[1]
    if (locator === undefined || await readFile(locator, 'utf8') !== original)
      throw new Error('RTK original output could not be recovered exactly')
    const recovered = await runTool('read', { file_path: locator })
    if (!text(recovered).includes('fixture-finished'))
      throw new Error('Native read did not recover the RTK original')
    await runTool('rtk_control', { action: 'bypass_next', tool: 'bash' })
    const bypassed = await runTool('bash', { command })
    if (text(bypassed) !== original || JSON.stringify(bypassed.value) !== JSON.stringify(compressed.value))
      throw new Error('RTK bypass changed the command result')
    const failed = await runTool('bash', { command: 'printf \'%s\n\' \'expected-fixture-failure\'; exit 7' })
    if (!text(failed).includes('[exit code: 7]') || text(failed).includes('[rtk-hooks:'))
      throw new Error('RTK changed a failed command')
    const searchRoot = join(process.env.DSH_HOME!, 'rtk-native-search-fixture-with-long-directory-name')
    await mkdir(searchRoot, { recursive: true })
    await Promise.all(Array.from({ length: 60 }, async (_, i) => writeFile(join(searchRoot, `sample-${i}.txt`), 'fixture-search-marker\n')))
    const glob = await runTool('glob', { pattern: '*.txt', path: searchRoot })
    if (!text(glob).includes('rtk-hooks: native-glob'))
      throw new Error('RTK did not compress the current native glob result')
    await writeFile(join(searchRoot, 'grep.txt'), 'fixture-search-marker\n'.repeat(200))
    const grep = await runTool('grep', {
      pattern: 'fixture-search-marker',
      path: join(searchRoot, 'grep.txt'),
    })
    if (!text(grep).includes('rtk-hooks: native-grep'))
      throw new Error('RTK did not compress the current native grep result')
    await ctx.extensionModes.change(parent.id, 'reverse', signal)
    const changedMode = ctx.agentPresets.presetForSession(parent.session)
    if (changedMode !== 'reverse')
      throw new Error('Existing-conversation mode change was not recorded')
    await ctx.extensionModes.change(parent.id, 'standard', signal)

    const side = await ctx.interactions.execute({ kind: 'side', sessionId: parent.id }, signal)
    const reset = await ctx.interactions.execute({ kind: 'reset', sessionId: side.sessionId, cause: 'manual' }, signal)
    const quick = await ctx.interactions.execute({ kind: 'btw', sessionId: parent.id }, signal)
    const quickAgent = ctx.agents.get(quick.sessionId)
    if (!quickAgent)
      throw new Error('Quick question Agent was not retained')
    const quickPermission = ctx.sandboxPolicy.resolve({ session: quickAgent.session }).mode
    await ctx.interactions.execute({ kind: 'close-btw', sessionId: quick.sessionId }, signal)
    parent.model.select({ provider: 'extension-acceptance', model: 'fixture' })
    class PredictionAdapter extends LlmAdapter {
      override async resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
        return Promise.resolve({
          provider,
          id: model,
          name: model,
          reasoning: {
            efforts: ['off', 'low', 'high'].map(id => ({
              id: ReasoningEffortId(id),
              name: id,
            })),
            defaultEffort: ReasoningEffortId('high'),
          },
        })
      }

      override async* stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
        if (options.reasoningEffort !== 'off' || options.maxTokens !== 512)
          throw new Error('Input prediction inherited an expensive conversation budget')
        yield {
          type: 'text-delta',
          index: 0,
          text: JSON.stringify({ suggestion: 'Please continue.' }),
        }
        yield {
          type: 'finish',
          reason: { kind: 'stop' },
        }
      }
    }
    const disposeStream = ctx.llm.registerAdapter(['extension-acceptance'], new PredictionAdapter())
    let prediction: string | undefined
    let followup: string | undefined
    try {
      prediction = (await ctx.interactions.execute({
        kind: 'predict',
        sessionId: parent.id,
        draft: 'Please',
        revision: 1,
        locale: 'en',
      }, signal)).suggestion
      if (prediction !== '')
        throw new Error('Typed input unexpectedly triggered a completion')
      const completed = parent.session.snapshotEvents().findLast(event => event.type === 'turn/end' && event.data.reason.kind === 'completed')
      if (completed === undefined)
        throw new Error('Acceptance fixture has no completed reply')
      const request = {
        kind: 'predict' as const,
        sessionId: parent.id,
        draft: '',
        revision: 2,
        locale: 'en' as const,
        afterTurnSeq: completed.seq,
      }
      followup = (await ctx.interactions.execute(request, signal)).suggestion
      const stale = await ctx.interactions.execute({ ...request, afterTurnSeq: completed.seq + 1 }, signal)
      if (stale.suggestion !== '')
        throw new Error('Stale empty-draft prediction was dispatched')
    }
    finally {
      disposeStream()
    }
    if (!await ctx.sessions.flush(parent.session))
      throw new Error('Acceptance history did not persist')
    const durable = await ctx.sessionPersistence.open(parent.id, 'read')
    try {
      const { events } = await durable.read()
      if (!events.some(event => event.type === 'system/message') || !events.some(event => event.type === 'plugin:input/prediction'))
        throw new Error('Durable acceptance history is incomplete')
    }
    finally {
      await durable.close()
    }
    const managed = await ctx.managedWorkspace.ensure(managedWorkspaceEnglish.defaultWorkspace, signal)
    const note = join(managed.path, 'acceptance-note.txt')
    await writeFile(note, 'Preserved managed workspace content')
    const repeated = await ctx.managedWorkspace.ensure(managedWorkspaceChinese.defaultWorkspace, signal)
    const created = await ctx.sessionController.create({ workspaceId: managed.workspaceId, agentPreset: 'standard' })
    const managedAgent = await ctx.sessionController.resolveAgent(created.sessionId)
    if ('error' in managedAgent)
      throw managedAgent.error
    const secondCreated = await ctx.sessionController.create({ workspaceId: managed.workspaceId, agentPreset: 'standard' })
    const secondAgent = await ctx.sessionController.resolveAgent(secondCreated.sessionId)
    if ('error' in secondAgent)
      throw secondAgent.error
    const firstDirectory = ctx.workingDirectory.get(managedAgent.agent.session)
    const secondDirectory = ctx.workingDirectory.get(secondAgent.agent.session)
    for (const agent of [managedAgent.agent, secondAgent.agent]) {
      setSandboxMode(agent.session, 'danger-full-access')
      setApprovalPolicy(agent.session, 'never')
    }
    const firstPwd = text(await runTool('bash', { command: 'printf A > session-marker.txt; pwd' }, managedAgent.agent))
    const secondPwd = text(await runTool('bash', { command: 'printf B > session-marker.txt; pwd' }, secondAgent.agent))
    const managedSide = await ctx.interactions.execute({ kind: 'side', sessionId: created.sessionId }, signal)
    const sideAgent = ctx.agents.get(managedSide.sessionId)
    const sideDirectory = sideAgent === undefined
      ? undefined
      : ctx.workingDirectory.get(sideAgent.session)
    if (!await ctx.sessions.flush(managedAgent.agent.session))
      throw new Error('Managed conversation could not persist')
    if (!await ctx.sessions.flush(secondAgent.agent.session))
      throw new Error('Second managed conversation could not persist')
    const forked = await ctx.sessionController.fork({ sessionId: created.sessionId, atSeq: managedAgent.agent.session.snapshotEvents().at(-1)!.seq })
    const forkAgent = await ctx.sessionController.resolveAgent(forked.sessionId)
    if ('error' in forkAgent)
      throw forkAgent.error
    const forkDirectory = ctx.workingDirectory.get(forkAgent.agent.session)
    const inheritedFile = await readFile(join(forkDirectory, 'session-marker.txt'), 'utf8')
    await writeFile(join(forkDirectory, 'session-marker.txt'), 'fork')
    const isolatedLog = await ctx.sessionPersistence.open(created.sessionId, 'read')
    let durableDirectory = false
    try {
      const { events } = await isolatedLog.read()
      durableDirectory = events.some(event => event.type === 'workspace-root/change' && event.data.cwd === firstDirectory)
    }
    finally {
      await isolatedLog.close()
    }
    const managedAccount = ctx.workspaceRegistry.get(managed.workspaceId)
    const resumeDirectory = async (legacy: boolean): Promise<boolean> => {
      const setup = async (scope: Context): Promise<void> => {
        installModelSelection(scope)
        await ctx.agentPresets.mount(scope, 'standard')
      }
      const owned = await ctx.agents.create({
        sessionId: SessionId(legacy ? 'acceptance-managed-legacy' : 'acceptance-managed-resume'),
        meta: { cwd: managed.path, agentPreset: 'standard' },
        setup,
      })
      handles.push(owned)
      await managedAccount!.attachSession(owned.agent.id)
      if (legacy)
        await ctx.workingDirectory.set(owned.agent, managed.path)
      const recorded = ctx.workingDirectory.get(owned.agent.session)
      if (!await ctx.sessions.flush(owned.agent.session))
        throw new Error('Managed resume fixture did not persist')
      await owned.dispose()
      const resumed = await ctx.agents.resume({ resumeSessionId: owned.agent.id, setup })
      handles.push(resumed)
      return ctx.workingDirectory.get(resumed.agent.session) === recorded
        && (!legacy || recorded === managed.path)
    }
    const restoredDirectory = await resumeDirectory(false)
    const legacyDirectoryPreserved = await resumeDirectory(true)
    return {
      durableReadback: true,
      managedWorkspace: {
        reused: repeated.workspaceId === managed.workspaceId,
        preserved: await readFile(note, 'utf8') === 'Preserved managed workspace content',
        title: managedAccount?.title,
        member: managedAccount?.sessionIds.includes(created.sessionId),
        preset: ctx.agentPresets.presetForSession(managedAgent.agent.session),
        directory: managed.path === await realpath(join(process.env.DSH_HOME!, 'workspaces', 'ungrouped')),
        isolated: firstDirectory !== secondDirectory
          && dirname(firstDirectory) === await realpath(join(process.env.DSH_HOME!, 'workspaces'))
          && basename(firstDirectory).startsWith('default-')
          && await readFile(join(firstDirectory, 'session-marker.txt'), 'utf8') === 'A'
          && await readFile(join(secondDirectory, 'session-marker.txt'), 'utf8') === 'B',
        sameAccount: managedAccount?.sessionIds.includes(created.sessionId) === true && managedAccount.sessionIds.includes(secondCreated.sessionId),
        terminalDirectories: firstPwd.includes(firstDirectory) && secondPwd.includes(secondDirectory),
        nativeRoots: ctx.sandboxPolicy.resolve({ session: managedAgent.agent.session }).workspaceRoot === firstDirectory
          && ctx.sandboxPolicy.resolve({ session: secondAgent.agent.session }).workspaceRoot === secondDirectory,
        durableDirectory,
        restoredDirectory,
        legacyDirectoryPreserved,
        sideDirectoryInherited: sideDirectory === firstDirectory && sideAgent?.session.header.cwd === firstDirectory,
        forkIsolated: forkDirectory !== firstDirectory && inheritedFile === 'A'
          && await readFile(join(firstDirectory, 'session-marker.txt'), 'utf8') === 'A'
          && managedAccount?.sessionIds.includes(forked.sessionId) === true,
      },
      modes,
      promptConditions,
      collaborationRestore: { enabledIdentity, disabledAfterRestore },
      collaborationTools,
      rtk: {
        originalRecovered: true,
        bypassed: true,
        failurePreserved: true,
        nativeSearch: true,
      },
      changedMode,
      restored: true,
      prediction,
      followup,
      predictionRecords: (await parent.session.readEvents()).filter(event => event.type === 'plugin:input/prediction').length,
      standardModules: ctx.agentPresets.inspectCompositions(parent.ctx).flatMap(row => row.modules.map(module => module.moduleName)),
      professionalMetadata: roster.filter(row => ['security', 'reverse', 'writing'].includes(row.id)),
      sideReset: side.sessionId !== reset.sessionId,
      oldSidePreserved: await ctx.sessionPersistence.stat(side.sessionId) !== undefined,
      quickPermission,
      quickClosed: ctx.agents.get(quick.sessionId) === undefined,
    }
  }
  finally {
    await Promise.all(handles.map(async handle => handle.dispose()))
  }
}

/** @param ctx - Test plugin scope owned by dsh. @returns Completion of the loopback acceptance endpoint registration. */
export async function apply(ctx: Context): Promise<void> {
  const info = process.env.DSH_EXTENSION_ACCEPTANCE_INFO
  if (info === undefined || info === '')
    throw new Error('Acceptance endpoint file is required')
  const server = createServer((request, response) => {
    if (request.url !== '/acceptance') {
      response.writeHead(404).end()
      return
    }
    void qualify(ctx).then((report) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(report))
    }, (error: unknown) => {
      response.writeHead(500, { 'content-type': 'text/plain' }).end(error instanceof Error
        ? error.stack
        : String(error))
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  ctx.effect(() => async () => new Promise<void>((resolve, reject) => {
    server.close(error => error
      ? reject(error)
      : resolve())
  }))
  const address = server.address()
  if (address === null || typeof address === 'string')
    throw new Error('Acceptance endpoint did not bind to TCP')
  await writeFile(info, `http://127.0.0.1:${address.port}/acceptance`)
}
