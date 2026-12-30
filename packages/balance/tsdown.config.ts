import { pluginConfig } from '../../tooling/build-config/src/plugins.ts'

export default pluginConfig({
  'metadata/host': 'src/metadata/host.ts',
  'metadata/remote-client': 'src/metadata/remote-client.ts',
  'index': 'src/index.ts',
  'types': 'src/types.ts',
}, false)
