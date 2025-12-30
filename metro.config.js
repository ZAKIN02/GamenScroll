const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add HTML files as assets so we can bundle games
config.resolver.assetExts.push('html');

module.exports = config;
