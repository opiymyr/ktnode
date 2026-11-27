const msgs = require('./messages');
module.exports = function(fastify) {
    fastify.get('/', (request, reply) => {
        reply.redirect('/catalog');
    });

    fastify.get('/catalog', (request, reply) => {
        try {
            const books = Eshop.getItemsFromCatalog();
            let message = '';
            
            if (books.length === 0) {
                message = msgs.CATALOG_SHOW_EMPTY;
            }
            const basketCount = Basket.size();
            reply.view('catalog', { 
                books: books,
                message: message,
                basketCount: basketCount
            });
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.view('catalog', { 
                books: [],
                message: msgs.CATALOG_SHOW_ERROR,
                basketCount: 0
            });
        }
    });

    fastify.get('/basket', (request, reply) => {
        try {
            const items = Eshop.getItemsFromBasket();
            let message = '';
            let total = 0;
            
            if (items.length === 0) {
                message = msgs.BASKET_SHOW_EMPTY;
            } else {
                total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
            }
            
            reply.view('basket', {
                items: items,
                message: message,
                total: total
            });
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.view('basket', {
                items: [],
                message: msgs.BASKET_SHOW_ERROR,
                total: 0
            });
        }
    });

    fastify.get('/admin/login', (request, reply) => {
        if (Eshop.isAdmin()) {
            return reply.redirect('/admin');
        }
        reply.view('login', { message: '' });
    });

    fastify.post('/admin/login', (request, reply) => {
        try {
            if (Eshop.logIn()) {
                return reply.redirect('/admin');
            }
            reply.status(401).view('login', { message: msgs.LOGIN_ERROR });
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).view('login', { message: msgs.LOGIN_ERROR });
        }
    });

    fastify.get('/admin/logout', (request, reply) => {
        Eshop.logOut();
        reply.redirect('/admin/login');
    });

    fastify.get('/admin/create_user', (request, reply) => {
        reply.view('create_user', { message: '' });
    });

    fastify.post('/admin/save_user', (request, reply) => {
        try {
            const user = new User(request.body);
            user.login = Cleaner.str(user.login);
            user.email = Cleaner.str(user.email);

            if (!user.login || !user.password) {
                return reply.status(400).view('create_user', { message: msgs.USER_ADD_EMPTY });
            }
            if (Eshop.userCheck(user)) {
                return reply.status(409).view('create_user', { message: msgs.USER_ADD_EXISTS });
            }

            Eshop.userAdd(user);
            const next = Eshop.isAdmin() ? '/admin' : '/admin/login';
            reply.header('Refresh', '3; url=' + next);
            reply.send(msgs.USER_ADD_OK);
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.USER_ADD_ERROR);
        }
    });

    fastify.get('/admin', (request, reply) => {
        reply.view('admin');
    });

    fastify.get('/admin/add_item_to_catalog', (request, reply) => {
        reply.view('add_item_to_catalog');
    });

    fastify.post('/admin/save_item_to_catalog', (request, reply) => {
        try {
            const book = new Book(request.body);
            Eshop.addItemToCatalog(book);
            reply.header('Refresh', '3; url=/admin/add_item_to_catalog');
            reply.send(msgs.CATALOG_ITEM_ADD_OK);
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.CATALOG_ITEM_ADD_ERROR);
        }
    });

    fastify.get('/add_item_to_basket', (request, reply) => {
         try {
            if (Eshop.addItemToBasket(request.query.id)) {
                reply.header('Refresh', '3; url=/catalog');
                reply.send(msgs.BASKET_ITEM_ADD_OK);
            } else {
                reply.status(400).send(msgs.BASKET_ITEM_ADD_ERROR);
            }
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.BASKET_ITEM_ADD_ERROR);
        }
    });

    fastify.get('/remove_item_from_basket', (request, reply) => {
        try {
            const id = Cleaner.int(request.query.id);
            
            if (Eshop.removeItemFromBasket(id)) {
                reply.header('Refresh', '3; url=/basket');
                reply.send(msgs.BASKET_ITEM_REMOVED_OK);
            } else {
                reply.status(400).send(msgs.BASKET_ITEM_REMOVED_ERROR);
            }
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.BASKET_ITEM_REMOVED_ERROR);
        }
    });

    fastify.get('/create_order', (request, reply) => {
        try {
            if (Basket.size === 0) {
                reply.header('Refresh', '3; url=/catalog');
                return reply.send('Корзина пуста! Через 3 секунды вы будете перенаправлены в каталог.');
            }
            reply.view('create_order');
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.ORDER_SAVED_ERROR);
        }
    });

    fastify.post('/save_order', (request, reply) => {
        try {
            const orderData = {
                customer: Cleaner.str(request.body.customer),
                email: Cleaner.str(request.body.email),
                phone: Cleaner.str(request.body.phone),
                address: Cleaner.str(request.body.address)
            };
            
            if (!orderData.customer || !orderData.email || !orderData.phone || !orderData.address) {
                reply.status(400).send('Все поля обязательны для заполнения');
                return;
            }
            
            Eshop.saveOrder(orderData);
            
            reply.header('Refresh', '3; url=/catalog');
            reply.send(msgs.ORDER_SAVED_OK);
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.status(500).send(msgs.ORDER_SAVED_ERROR);
        }
    });

    fastify.get('/admin/orders', (request, reply) => {
        try {
            const orders = Eshop.getOrders();
            reply.view('orders', { orders: orders });
        } catch (err) {
            errors_log(err.message, __filename, err.lineNumber || 'unknown');
            reply.view('orders', { orders: [] });
        }
    });


    fastify.setNotFoundHandler((request, reply) => {
        reply.status(404).send('404 - Страница не найдена');
    });
};