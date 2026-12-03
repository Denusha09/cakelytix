require('dotenv').config();
const { createServer } = require('node:http');
const { createApp } = require('./app');
const pool = require('./db');
const { attachRealtime } = require('./realtime');
const { startNotificationWorker } = require('./mailer');

const port = Number(process.env.PORT || 5000);
const server=createServer(createApp(pool));
attachRealtime(server,pool);
server.listen(port, () => {
  console.log(`Cakelytix API and Socket.IO listening on port ${port}`);
  startNotificationWorker(pool);
});
