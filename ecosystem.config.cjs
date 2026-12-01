// pm2 process file: `pm2 start ecosystem.config.cjs`
// Edit ORIGIN to your public web URL before starting.
module.exports = {
  apps: [
    {
      name: 'healthplus-api',
      cwd: './packages/backend-express',
      script: 'App.ts',
      interpreter: `${process.env.HOME}/.bun/bin/bun`,
      env: { NODE_ENV: 'production' }
    },
    {
      name: 'healthplus-web',
      cwd: './packages/web-app',
      script: 'build/index.js',
      env: { PORT: 3000, HOST: '127.0.0.1', ORIGIN: 'https://app.yourdomain.com' }
    }
  ]
};
