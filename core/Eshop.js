const path = require('path');
const db = require(path.join(global.DB_PATH, 'db'));
const bcrypt = require('bcrypt');

const TOKEN_COOKIE = 'token';
const TOKEN_TTL = 60 * 60; 
class Eshop {
    static #db = null;
    static #request = null;
    static #reply = null;
    static #user = null; 

    static initAuth(request, reply) {
        Eshop.#request = request;
        Eshop.#reply = reply;
        Eshop.#user = null;
    }

    static getCurrentUser() {
        return Eshop.#user;
    }

    static init(DB_CONFIG) {
        Eshop.#db = db.init(path.join(global.DB_PATH, DB_CONFIG.NAME + '.db'));
    }
    static addItemToCatalog(book) {
        const title = Cleaner.str(book.title);
        const author = Cleaner.str(book.author);
        const price = Cleaner.uint(book.price);
        const pubyear = Cleaner.uint(book.pubyear);
        
        return db.addItemToCatalog(title, author, price, pubyear);
    }
    static getItemsFromCatalog() {
        const rows = db.getCatalog();
        return rows.map(row => new Book(row));
    }
    static addItemToBasket(id) {
        id = Cleaner.uint(id);
        if(!id) return false;
        Basket.add(id);
        return true;
    }
    static getItemsFromBasket() {
        const basket = Basket.get();
        const ids = Object.keys(basket).map(id => parseInt(id));
        if (ids.length === 0) {
            return [];
        }
        
        const items = db.getItemsForBasket(ids);
        return items.map(item => {
            const id = String(item.id);
            item.quantity = basket[id] || 0;
            return item;
        });
    }
    static removeItemFromBasket(id) {
        id = Cleaner.uint(id);
        if (!id) return false;
        Basket.remove(id);
        return true;
    }

    static saveOrder(orderData) {
        const order_id = Basket.getOrderId();
        
        db.saveOrder(
            order_id,
            orderData.customer,
            orderData.email,
            orderData.phone,
            orderData.address
        );
    
        const basket = Basket.get();
        for (const [item_id, quantity] of Object.entries(basket)) {
            db.saveOrderedItems(order_id, parseInt(item_id), quantity);
        }
    
        Basket.clear();
        
        return order_id;
    }
    
    static getOrders() {
        const ordersData = db.getOrders();
        const orders = [];
        
        for (const orderData of ordersData) {
            const items = db.getOrderedItems(orderData.order_id);
            const order = new Order(orderData);
            order.items = items.map(item => new Book(item));
            order.total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
            orders.push(order);
        }
        
        return orders;
    }

    static userAdd(user) {
        const login = Cleaner.str(user.login);
        const email = Cleaner.str(user.email);
        const password = String(user.password || '');
        if (!login || !password) return false;

        if (Eshop.userCheck({ login })) return false;

        db.saveAdmin(login, Eshop.createHash(password), email);
        return true;
    }

    static userCheck(user) {
        const login = Cleaner.str(user.login);
        if (!login) return false;
        return !!db.getAdmin(login);
    }

    static userGet(user) {
        const login = Cleaner.str(user.login);
        if (!login) return null;
        const row = db.getAdmin(login);
        return row ? new User(row) : null;
    }

    static createHash(password) {
        return bcrypt.hashSync(String(password), 10);
    }

    static usersExist() {
        return db.countAdmins() > 0;
    }

    static isAdmin() {
        const request = Eshop.#request;
        if (!request || !request.cookies) return false;

        const token = request.cookies[TOKEN_COOKIE];
        if (!token) return false;

        try {
            const payload = request.server.jwt.verify(token);
            const user = Eshop.userGet({ login: payload.login });
            if (!user) return false;
            Eshop.#user = user;
            return true;
        } catch (err) {
            return false;
        }
    }

    static logIn() {
        const request = Eshop.#request;
        const reply = Eshop.#reply;
        const body = (request && request.body) || {};
        const login = Cleaner.str(body.login);
        const password = String(body.password || '');

        const user = Eshop.userGet({ login });
        if (!user || !password || !bcrypt.compareSync(password, user.password)) {
            return false;
        }

        const token = request.server.jwt.sign(
            { id: user.id, login: user.login },
            { expiresIn: TOKEN_TTL }
        );
        reply.setCookie(TOKEN_COOKIE, token, {
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            maxAge: TOKEN_TTL
        });
        Eshop.#user = user;
        return true;
    }

    static logOut() {
        Eshop.#reply.clearCookie(TOKEN_COOKIE, { path: '/' });
        Eshop.#user = null;
    }

}
module.exports = Eshop;
