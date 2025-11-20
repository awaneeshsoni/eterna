"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const queue_1 = require("./queue");
const config_1 = require("./config");
const start = async () => {
    try {
        (0, queue_1.setupWorker)();
        await app_1.app.listen({ port: Number(config_1.config.port), host: '0.0.0.0' });
        console.log(`Server running at http://localhost:${config_1.config.port}`);
    }
    catch (err) {
        app_1.app.log.error(err);
        process.exit(1);
    }
};
start();
