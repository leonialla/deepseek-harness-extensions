import { pluginConfig } from '../../tooling/build-config/src/plugins.ts'

export default pluginConfig({ index: 'src/index.ts', types: 'src/types.ts', agent: 'src/agent.ts' }, false)
