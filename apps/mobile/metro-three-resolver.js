function shouldUseThreeEsm(moduleName, platform) {
  return moduleName === 'three' && (platform === 'android' || platform === 'ios');
}

module.exports = { shouldUseThreeEsm };
