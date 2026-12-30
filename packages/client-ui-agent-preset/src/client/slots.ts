/** Mode-owned settings and conversation contributions, declared at their render sites. */
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotMap {
    'settings.mode.materials': { kind: 'list', scope: 'root', owner: { modeId: string } }
    'conversation.mode.notice': { kind: 'list', scope: 'root', owner: { modeId: string } }
  }
}
export {}
