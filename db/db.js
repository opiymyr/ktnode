const Database = require('better-sqlite3');

let db = null;

function init(dbPath) {
    db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    return db;
}

function addItemToCatalog(title, author, price, pubyear) {
    const sql = 'INSERT INTO catalog (title, author, price, pubyear) VALUES (@title, @author, @price, @pubyear)';
    return db.prepare(sql).run({ title, author, price, pubyear });
}

function getCatalog() {
    const sql = 'SELECT id, title, author, price, pubyear FROM catalog ORDER BY id';
    return db.prepare(sql).all();
}

function getItemsForBasket(ids) {
    const placeholders = ids.map(() => '?').join(',');
    const sql = `SELECT id, title, author, price, pubyear FROM catalog WHERE id IN (${placeholders})`;
    return db.prepare(sql).all(ids);
}

function saveOrder(order_id, customer, email, phone, address) {
    const sql = 'INSERT INTO orders (order_id, customer, email, phone, address) VALUES (@order_id, @customer, @email, @phone, @address)';
    return db.prepare(sql).run({ order_id, customer, email, phone, address });
}

function saveOrderedItems(order_id, item_id, quantity) {
    const sql = 'INSERT INTO ordered_items (order_id, item_id, quantity) VALUES (@order_id, @item_id, @quantity)';
    return db.prepare(sql).run({ order_id, item_id, quantity });
}

function getOrders() {
    const sql = 'SELECT id, order_id, customer, email, phone, address, unixepoch(created) as created FROM orders ORDER BY created DESC';
    return db.prepare(sql).all();
}

function getOrderedItems(orderId) {
    const sql = `
        SELECT oi.id, oi.order_id, oi.item_id, oi.quantity, c.title, c.author, c.price 
        FROM ordered_items oi
        JOIN catalog c ON oi.item_id = c.id
        WHERE oi.order_id = @orderId
    `;
    return db.prepare(sql).all({ orderId });
}

function saveAdmin(login, password, email) {
    const sql = 'INSERT INTO admins (login, password, email) VALUES (@login, @password, @email)';
    return db.prepare(sql).run({ login, password, email });
}

function getAdmin(login) {
    const sql = 'SELECT id, login, password, email, created FROM admins WHERE login = @login';
    return db.prepare(sql).get({ login });
}

function countAdmins() {
    return db.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
}

module.exports = {
    init,
    addItemToCatalog,
    getCatalog,
    getItemsForBasket,
    saveOrder,
    saveOrderedItems,
    getOrders,
    getOrderedItems,
    saveAdmin,
    getAdmin,
    countAdmins
};