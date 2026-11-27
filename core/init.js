const ERROR_MSG = 'Срочно обратитесь к администратору! admin@email.info';
const path = require('path');
const fs = require('fs');

const CORE_DIR = path.join(__dirname, '..', 'core');
const VIEWS_DIR = path.join(__dirname, '..', 'views');
const ADMIN_DIR = CORE_DIR + '/admin';
const ERROR_LOG = ADMIN_DIR + '/error.log';

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-eshop-secret';

const LOGIN_URL = '/admin/login';
const PUBLIC_ADMIN_PATHS = ['/admin/login', '/admin/logout'];
const BOOTSTRAP_ADMIN_PATHS = ['/admin/create_user', '/admin/save_user'];

const STATIC_PATHS = ['/styles', '/images', '/css', '/admin', '/.well-known'];

module.paths.push(CORE_DIR);
module.paths.push(VIEWS_DIR);
module.paths.push(ADMIN_DIR);



global.errors_log = function(msg, file, line) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${msg} в файле ${file} на строке ${line}\n`;
    
    const logDir = path.dirname(ERROR_LOG);
    if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
    }
    
    fs.appendFileSync(ERROR_LOG, logMessage, 'utf8');
    console.error(ERROR_MSG);
}

process.on('uncaughtException', (err) => {
    console.log(err)
    errors_log(err.message, err.fileName || 'unknown', err.lineNumber || 'unknown');
    console.error(ERROR_MSG);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    errors_log(String(reason), 'unhandledRejection', '');
    console.error(ERROR_MSG);
});
global.DB_PATH = path.join(__dirname, '..', 'db');
global.Cleaner = require('Cleaner');
global.Eshop = require('Eshop');
global.Book = require('Book');
global.Basket = require('Basket');
global.Order = require('Order');
global.User = require('User');

module.exports = function(fastify) {
    fastify.register(require('@fastify/cookie'))
    
    fastify.register(require('@fastify/formbody'));

    fastify.register(require('@fastify/jwt'), { secret: JWT_SECRET });

    fastify.register(require('@fastify/static'), {
        root: path.join(__dirname, '..', 'assets'),
        prefix: '/', 
        decorateReply: false
    });
    
    const EJS = require('ejs');
    
    fastify.register(require('@fastify/view'), {
        engine: {
            ejs: EJS
        },
        root: VIEWS_DIR,
        viewExt: 'ejs',
        layout: 'main.ejs'
    });

    
    fastify.addHook('preHandler', (request, reply, done) => {
        const path = request.url;
        const isStatic = STATIC_PATHS.some(staticPath => path.startsWith(staticPath));
        if (!isStatic) {
            Basket.init(request, reply);
        }
        done();
    });
    
    fastify.addHook('preHandler', async (request, reply) => {
        Eshop.initAuth(request, reply);

        const urlPath = request.url.split('?')[0].replace(/\/+$/, '') || '/';
        const isAdminArea = urlPath === '/admin' || urlPath.startsWith('/admin/');
        if (!isAdminArea) return;

        if (PUBLIC_ADMIN_PATHS.includes(urlPath)) return;
        if (Eshop.isAdmin()) return;
        if (BOOTSTRAP_ADMIN_PATHS.includes(urlPath) && !Eshop.usersExist()) return;

        return reply.redirect(LOGIN_URL);
    });

    const DB_CONFIG = {
        HOST: '',
        USER: '',
        PASS: '',
        NAME: 'eshop'
    };
    Eshop.init(DB_CONFIG);
    
    console.log('Система инициализирована');
};