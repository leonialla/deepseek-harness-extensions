import { pluginConfig } from '../../tooling/build-config/src/plugins.ts'

export default pluginConfig({ index: 'src/index.ts', control: 'src/control.ts', team: 'src/team.ts' }, false)
