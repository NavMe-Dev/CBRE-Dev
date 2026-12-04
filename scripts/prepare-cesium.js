import {cpSync, mkdirSync} from 'node:fs'
import {join} from 'node:path'

const destination = 'public/cesium'
mkdirSync(destination, {recursive:true})
for (const folder of ['Assets','ThirdParty','Widgets','Workers']) {
  cpSync(join('node_modules/cesium/Build/Cesium', folder), join(destination, folder), {recursive:true})
}
