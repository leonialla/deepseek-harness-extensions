import { pluginConfig } from '../../tooling/build-config/src/plugins.ts'

export default pluginConfig({ index: 'src/index.ts', types: 'src/types.ts', remote: 'src/remote.ts' }, true)
