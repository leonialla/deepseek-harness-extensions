/** Display copy owned by the professional preset extension. @module */
export const professionalModes = {
  security: {
    en: { name: 'Security', description: 'Security analysis and testing: inspect code and configuration, reproduce issues, verify fixes, and retain evidence.' },
    zh: { name: '渗透测试', description: '安全分析与测试：检查代码和配置、复现问题、验证修复，并保留可复核的操作与结果。' },
  },
  reverse: {
    en: { name: 'Reverse engineering', description: 'Trace application behavior, inspect binaries and protocols, and connect findings to verifiable evidence.' },
    zh: { name: '逆向工程', description: '分析程序、二进制与协议，追踪调用和运行行为，用证据还原实现。' },
  },
  writing: {
    en: { name: 'Writing', description: 'Fiction, scripts, and long-form writing: research, continue, and revise while preserving characters, viewpoint, and continuity.' },
    zh: { name: '写作模式', description: '小说、剧本与长文创作：整理资料、续写和润色，保持人物、视角与情节一致。' },
  },
} as const
