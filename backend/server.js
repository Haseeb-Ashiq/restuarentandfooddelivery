const app = require("./src/app");
const http = require('http');
const { initSocket } = require('./src/utils/socket');
const { startOrderWorker } = require('./src/workers/order.worker');
const { startEmailWorker } = require('./src/workers/email.worker');
require('dotenv').config();
(() => {
  console.log(process.env.REDIS_HOST, process.env.REDIS_PORT)
})()
const httpServer = http.createServer(app)
initSocket(httpServer)
startOrderWorker()
startEmailWorker()
httpServer.listen(5000, () => console.log('server is running at 5000'))
