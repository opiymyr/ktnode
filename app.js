const fastify = require('fastify')();

require('./core/init')(fastify);

require('./core/router')(fastify);

const start = async () => {
    try {
        await fastify.listen({ port: 3000 });
        console.log('Сервер запущен на http://localhost:3000');
    } catch (err) {
        console.error('Ошибка запуска сервера:', err);
        process.exit(1);
    }
};

start();