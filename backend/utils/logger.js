// utils/logger.js
const winston = require('winston');
require('winston-daily-rotate-file');

const { combine, timestamp, printf, colorize, errors } = winston.format;

const fmt = printf(({ level, message, timestamp, stack }) =>
  `${timestamp} [${level}] ${stack || message}`
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(errors({ stack: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), fmt),
  transports: [
    new winston.transports.Console({
      format: combine(colorize(), timestamp({ format: 'HH:mm:ss' }), fmt),
    }),
    new winston.transports.DailyRotateFile({
      filename:    'logs/app-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles:    '14d',
      maxSize:     '20m',
    }),
    new winston.transports.DailyRotateFile({
      level:       'error',
      filename:    'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles:    '30d',
    }),
  ],
});

module.exports = logger;
