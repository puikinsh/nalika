import { ensureLabels, links, movement } from './operations.mjs';
import { check, text, record } from './database.mjs';
import { allow } from './identity.mjs';

const transitions = {
  Processing: ['Ready', 'Cancelled'],
  Ready: ['Fulfilled', 'Cancelled'],
  Fulfilled: [],
  Cancelled: [],
};

export function orders(db, params) {
  const size = 10;
  const filter = (params.get('q') || '').trim().normalize('NFC').toLowerCase();
  const status = params.get('status') || '';
  const page = Number(params.get('page') || 1);
  check(
    filter.length <= 100 &&
      (!status || Object.hasOwn(transitions, status)) &&
      Number.isSafeInteger(page) &&
      page >= 1,
  );
  const where = "instr(fold('ORD-' || id || ' ' || customer || ' ' || product), ?) > 0";
  const counts = { All: 0, Processing: 0, Ready: 0, Fulfilled: 0, Cancelled: 0 };
  for (const row of db
    .prepare('SELECT status,COUNT(*) n FROM orders WHERE ' + where + ' GROUP BY status')
    .all(filter)) {
    counts[row.status] = row.n;
    counts.All += row.n;
  }
  const total = counts[status || 'All'];
  const last = Math.max(1, Math.ceil(total / size));
  const index = Math.min(page, last);
  const orderBy = params.get('sort') === 'value' ? 'cents DESC,id DESC' : 'id DESC';
  const rows = db
    .prepare(
      `SELECT * FROM orders WHERE ${where} AND (status=? OR ?='') ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    )
    .all(filter, status, status, size, (index - 1) * size);
  return { rows, counts, total, page: index, last, size };
}
export function activity(db, id = null) {
  return db
    .prepare(
      `SELECT h.id,u.name,h.action,h.subject,h.at,h.order_id AS orderId
    FROM history h JOIN users u ON h.actor=u.id
    WHERE (? IS NULL OR h.order_id=?) ORDER BY h.id DESC LIMIT 100`,
    )
    .all(id, id);
}
export function detail(db, id) {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  check(order, 404, 'Order not found.');
  return { order, next: transitions[order.status], history: activity(db, id), ...links(db, order) };
}
export function createOrder(db, user, body) {
  allow(user, 'orders');
  const customer = text(body.customer);
  const product = text(body.product);
  const { quantity, cents } = body;
  check(
    Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 9999,
    400,
    'Enter a quantity from 1 to 9,999.',
  );
  check(Number.isSafeInteger(cents) && cents > 0 && cents <= 999999999, 400, 'Enter a valid order total.');
  const [customerId, itemId] = ensureLabels(db, customer, product);
  const id = db
    .prepare(
      `INSERT INTO orders(customer,product,quantity,cents,status,created,customer_id,item_id)
    VALUES (?,?,?,?,'Processing',?,?,?)`,
    )
    .run(
      customer,
      product,
      quantity,
      cents,
      new Date().toISOString().slice(0, 10),
      customerId,
      itemId,
    ).lastInsertRowid;
  record(db, user.id, 'Created order', 'ORD-' + id, id);
  return { id };
}
export function updateOrder(db, user, id, body) {
  allow(user, 'orders');
  const { order, next, item } = detail(db, id);
  check(
    order.version === body.version,
    409,
    'Someone updated this order. Reopen it to see the latest status.',
  );
  check(next.includes(body.status), 409, 'This status change is unavailable.');
  if (body.status === 'Fulfilled' && item.stock !== null)
    movement(db, user, item, -order.quantity, 'Fulfilled order', id);
  db.prepare('UPDATE orders SET status=?,version=version+1 WHERE id=?').run(body.status, id);
  record(db, user.id, order.status + ' → ' + body.status, 'ORD-' + id, id);
  return { id };
}
