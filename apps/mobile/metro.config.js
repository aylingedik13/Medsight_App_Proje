const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const { shouldUseThreeEsm } = require('./metro-three-resolver');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

if (!config.resolver.assetExts.includes('glb')) {
  config.resolver.assetExts.push('glb');
}

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (shouldUseThreeEsm(moduleName, platform)) {
    return context.resolveRequest(context, 'three/build/three.module.js', platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
