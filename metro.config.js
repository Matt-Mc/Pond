const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname)

// Add resolver to handle web-incompatible packages
config.resolver = {
  ...config.resolver,
  resolveRequest: (context, moduleName, platform) => {
    // Mock react-native-qrcode-svg on web
    if (platform === 'web' && moduleName === 'react-native-qrcode-svg') {
      return {
        type: 'empty',
      };
    }

    // Mock react-native-markdown-display on web
    if (platform === 'web' && moduleName === 'react-native-markdown-display') {
      return {
        type: 'empty',
      };
    }

    // Otherwise, use the default resolver
    return context.resolveRequest(context, moduleName, platform);
  },
};

module.exports = withNativeWind(config, { input: './global.css' })
