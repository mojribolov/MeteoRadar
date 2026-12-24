require('./scripts/map.cjs')();
const { getDefaultConfig } = require('expo/metro-config');
const { dhmz } = require('./scripts/dhmz.cjs');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => dhmz(req, res, () => next(req, res, done));
};
module.exports = config;
