const path = require('path');

module.exports = (env, argv) => {
  const isDev = argv.mode === 'development';

  return {
    mode: isDev ? 'development' : 'production',
    entry: './electron/main.ts',
    target: 'node',
    node: {
      __dirname: false,
      __filename: false,
    },
    externals: {
      electron: 'commonjs electron',
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          use: 'ts-loader',
          exclude: /node_modules/,
        },
      ],
    },
    resolve: {
      extensions: ['.ts', '.js'],
    },
    output: {
      filename: 'main.js',
      path: path.resolve(__dirname, 'dist/electron'),
      library: {
        type: 'commonjs2',
      },
    },
    devtool: isDev ? 'source-map' : false,
    plugins: [],
  };
};