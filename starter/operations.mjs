import { check, text, record } from './database.mjs';
import { allow } from './identity.mjs';
import { reasons, flags, declines } from '../nalika/js/workspace/return-model.mjs';

const units = (n) => n + (n === 1 ? ' unit' : ' units');
const active = ['Requested', 'Credit due'];
const orderCredit = `SELECT r.id AS return_id,r.cents,r.order_id,c.id,c.at,u.name AS actor FROM credits c
 JOIN returns r ON r.id=c.return_id JOIN orders o ON o.id=r.order_id LEFT JOIN users u ON u.id=c.actor`;
const ticketRows = `SELECT t.*,c.name AS customer,u.name AS assignee,(u.enabled=1 AND u.role!='Viewer') AS enabled,r.id AS return_id,r.status AS return_status
 FROM tickets t JOIN customers c ON c.id=t.customer_id LEFT JOIN users u ON u.id=t.owner
 LEFT JOIN returns r ON r.ticket_id=t.id`;
const returnRows = `SELECT r.*,o.customer,o.customer_id,o.product,o.item_id,c.id AS credit_id
 FROM returns r JOIN orders o ON o.id=r.order_id LEFT JOIN credits c ON c.return_id=r.id`;
const itemRows = `SELECT *,CASE WHEN stock IS NULL THEN 'Uncounted' WHEN stock<=minimum THEN 'Low stock' ELSE 'In stock' END AS status FROM items`;
const customers = `SELECT c.*,COALESCE(b.cents,0) AS balance,COALESCE(o.n,0) AS orders,COALESCE(t.n,0) AS tickets FROM customers c
 LEFT JOIN (SELECT customer_id,count(*) n FROM orders GROUP BY customer_id)o ON o.customer_id=c.id
 LEFT JOIN (SELECT customer_id,count(*) n FROM tickets WHERE status<>'Resolved' GROUP BY customer_id)t ON t.customer_id=c.id
 LEFT JOIN (SELECT customer_id,sum(r.cents) AS cents FROM orders JOIN returns r ON r.order_id=orders.id JOIN credits cr ON cr.return_id=r.id GROUP BY customer_id)b ON b.customer_id=c.id`;
const queues = {
  customers: {
    sql: customers,
    match: "name||' '||contact||' '||email||' CUS-'||id",
    order: 'name COLLATE NOCASE,id',
    filters: { 'With credits': 'balance>0', 'Open tickets': 'tickets>0' },
  },
  inventory: {
    sql: itemRows,
    match: "name||' SKU-'||id",
    order: 'name COLLATE NOCASE,id',
    filters: {
      'Low stock': "status='Low stock'",
      Uncounted: 'stock IS NULL',
      'In stock': "status='In stock'",
    },
  },
  tickets: {
    sql: ticketRows,
    match:
      "subject||' '||customer||' TKT-'||id||' ORD-'||coalesce(order_id,'')||' '||coalesce(assignee,'')",
    order: "status='Resolved',priority='Urgent' DESC,updated DESC,id DESC",
    filters: {
      Active: "status!='Resolved'",
      Unassigned: "status!='Resolved' AND (owner IS NULL OR enabled=0)",
      Urgent: "status!='Resolved' AND priority='Urgent'",
      Resolved: "status='Resolved'",
    },
  },
  returns: {
    sql: returnRows,
    match: "customer||' '||product||' RET-'||id||' ORD-'||order_id||' TKT-'||ticket_id",
    order: "status IN ('Credited','Declined'),updated DESC,id DESC",
    filters: {
      Requested: "status='Requested'",
      'Credit due': "status='Credit due'",
      Flagged: "flag!=''",
      Credited: "status='Credited'",
      Declined: "status='Declined'",
    },
  },
};

function row(db, sql, id) {
  check(Number.isSafeInteger(id) && id > 0);
  const value = db.prepare(sql).get(id);
  check(value, 404, 'Record not found.');
  return value;
}
function current(target, body) {
  check(target.version === body.version, 409, 'This record changed. Reopen it to get the latest details.');
}
export function queue(db, kind, params) {
  const { sql, match, order, filters } = queues[kind];
  const q = (params.get('q') || '').trim().normalize('NFC').toLowerCase();
  const selection = params.get('status') || '';
  const page = Number(params.get('page') || 1);
  check(
    q.length <= 100 &&
      (!selection || Object.hasOwn(filters, selection)) &&
      Number.isSafeInteger(page) &&
      page > 0,
  );
  const counts = { All: '1', ...filters };
  const clause = `FROM (${sql}) WHERE instr(fold(${match}),?)>0`;
  const tallies = Object.entries(counts).map(
    ([name, condition]) => `count(*) FILTER(WHERE ${condition}) AS "${name}"`,
  );
  const totals = db.prepare('SELECT ' + tallies.join(',') + ' ' + clause).get(q);
  const total = totals[selection || 'All'],
    size = 10,
    last = Math.max(1, Math.ceil(total / size)),
    index = Math.min(page, last);
  const rows = db
    .prepare(`SELECT * ${clause} AND (${counts[selection || 'All']}) ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(q, size, (index - 1) * size);
  return { rows, counts: totals, total, size, last, page: index };
}
export function links(db, order) {
  const returns = db.prepare('SELECT * FROM returns WHERE order_id=? ORDER BY id DESC').all(order.id);
  const tickets = db
    .prepare('SELECT id,subject,status FROM tickets WHERE order_id=? ORDER BY id DESC')
    .all(order.id);
  const item = row(db, 'SELECT * FROM items WHERE id=?', order.item_id);
  const used = returns.filter((r) => r.status === 'Credited').reduce((n, r) => n + r.quantity, 0);
  const open = returns.find((r) => active.includes(r.status));
  const available = order.status === 'Fulfilled' && !open ? order.quantity - used : 0;
  const options = { reasons, available, used };
  return { returns, tickets, item, options };
}
export function read(db, kind, id) {
  if (kind === 'customers') {
    const customer = row(db, customers + ' WHERE c.id=?', id);
    return {
      customer,
      orders: db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC').all(id),
      tickets: db.prepare('SELECT * FROM tickets WHERE customer_id=? ORDER BY id DESC').all(id),
      returns: db.prepare(returnRows + ' WHERE o.customer_id=? ORDER BY r.id DESC').all(id),
      credits: db.prepare(orderCredit + ' WHERE o.customer_id=? ORDER BY c.id DESC').all(id),
    };
  }
  if (kind === 'inventory')
    return {
      item: row(db, itemRows + ' WHERE id=?', id),
      movements: db
        .prepare(
          'SELECT m.*,u.name FROM movements m JOIN users u ON u.id=m.actor WHERE item_id=? ORDER BY m.id DESC LIMIT 50',
        )
        .all(id),
      orders: db.prepare('SELECT * FROM orders WHERE item_id=? ORDER BY id DESC LIMIT 20').all(id),
    };
  if (kind === 'tickets') {
    const ticket = row(db, ticketRows + ' WHERE t.id=?', id);
    const order = ticket.order_id ? row(db, 'SELECT * FROM orders WHERE id=?', ticket.order_id) : null;
    return {
      ticket,
      order,
      options: order && links(db, order).options,
      owners: db
        .prepare(
          "SELECT id,name FROM users WHERE enabled=1 AND role IN ('Admin','Member') ORDER BY name,id",
        )
        .all(),
      notes: db
        .prepare(
          'SELECT n.body,n.at,u.name FROM notes n JOIN users u ON u.id=n.actor WHERE ticket_id=? ORDER BY n.id DESC',
        )
        .all(id),
    };
  }
  const entry = row(db, returnRows + ' WHERE r.id=?', id);
  return {
    entry,
    flags,
    declines,
    item: row(db, itemRows + ' WHERE id=?', entry.item_id),
    credit: db.prepare(orderCredit + ' WHERE r.id=?').get(id) || null,
    events: db
      .prepare(
        'SELECT h.at,h.action,u.name FROM history h JOIN users u ON u.id=h.actor WHERE h.order_id=? AND h.subject=? ORDER BY h.id DESC',
      )
      .all(entry.order_id, 'RET-' + id),
  };
}
export function ensureLabels(db, customer, product) {
  db.prepare('INSERT INTO customers(name) VALUES(?) ON CONFLICT(name) DO NOTHING').run(customer);
  db.prepare('INSERT INTO items(name) VALUES(?) ON CONFLICT(name) DO NOTHING').run(product);
  return [
    db.prepare('SELECT id FROM customers WHERE name=?').get(customer).id,
    db.prepare('SELECT id FROM items WHERE name=?').get(product).id,
  ];
}
export function movement(db, user, item, delta, reason, orderId = null, returnId = null) {
  const balance = (item.stock ?? 0) + delta;
  check(balance >= 0, 409, 'Insufficient stock. Update the inventory count before fulfillment.');
  db.prepare('UPDATE items SET stock=?,version=version+1 WHERE id=?').run(balance, item.id);
  db.prepare(
    'INSERT INTO movements(item_id,actor,reason,delta,balance,order_id,return_id,at) VALUES (?,?,?,?,?,?,?,?)',
  ).run(item.id, user.id, reason, delta, balance, orderId, returnId, Date.now());
}
function optional(value, limit) {
  return value == null || value === '' ? '' : text(value, limit);
}
function profile(db, user, id, body) {
  const email = optional(body.email, 254),
    contact = optional(body.contact, 100);
  check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, 'Enter a valid contact email.');
  if (id) {
    current(row(db, 'SELECT * FROM customers WHERE id=?', id), body);
    db.prepare('UPDATE customers SET email=?,contact=?,version=version+1 WHERE id=?').run(
      email,
      contact,
      id,
    );
    record(db, user.id, 'Edited contact', 'CUS-' + id);
  } else {
    const name = text(body.name);
    check(
      !db.prepare('SELECT 1 FROM customers WHERE name=?').get(name),
      409,
      'This customer already exists.',
    );
    id = db
      .prepare('INSERT INTO customers(name,contact,email) VALUES(?,?,?)')
      .run(name, contact, email).lastInsertRowid;
    record(db, user.id, 'Added customer', 'CUS-' + id);
  }
  return { id };
}
function count(db, user, id, body) {
  const { stock, minimum } = body;
  check(
    [stock, minimum].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 99999999),
    400,
    'Enter non-negative whole numbers for both counts.',
  );
  let reason = 'Opening count';
  if (id) {
    current(row(db, 'SELECT * FROM items WHERE id=?', id), body);
    reason = text(body.reason, 140);
  } else {
    const name = text(body.name);
    check(
      !db.prepare('SELECT id FROM items WHERE name=?').get(name),
      409,
      'This item already exists. Update its count instead.',
    );
    id = db.prepare('INSERT INTO items(name) VALUES(?)').run(name).lastInsertRowid;
  }
  const item = row(db, 'SELECT * FROM items WHERE id=?', id);
  db.prepare('UPDATE items SET minimum=? WHERE id=?').run(minimum, id);
  movement(db, user, item, stock - (item.stock ?? 0), reason);
  record(db, user.id, 'Counted ' + units(stock), 'SKU-' + id);
  return { id };
}
function message(value) {
  check(
    typeof value === 'string' &&
      value.trim() &&
      value.length <= 1500 &&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value),
    400,
    'Enter up to 1,500 characters.',
  );
  return value.trim();
}
const priorities = ['Low', 'Normal', 'High', 'Urgent'];
function ticket(db, user, id, body) {
  const now = Date.now();
  if (!id) {
    const order = body.orderId != null ? row(db, 'SELECT * FROM orders WHERE id=?', body.orderId) : null;
    const customer =
      order?.customer_id ?? row(db, 'SELECT id FROM customers WHERE id=?', body.customerId).id;
    check(
      !order || body.customerId == null || body.customerId === customer,
      409,
      'This order belongs to a different customer.',
    );
    check(priorities.includes(body.priority));
    id = db
      .prepare(
        "INSERT INTO tickets(customer_id,order_id,subject,request,priority,status,updated) VALUES(?,?,?,?,?,'Open',?)",
      )
      .run(
        customer,
        order?.id ?? null,
        text(body.subject, 120),
        message(body.request),
        body.priority,
        now,
      ).lastInsertRowid;
    record(db, user.id, 'Opened ticket', 'TKT-' + id, order?.id);
  } else {
    const t = row(db, ticketRows + ' WHERE t.id=?', id);
    current(t, body);
    check(
      ['Open', 'In progress', 'Waiting', 'Resolved'].includes(body.status) &&
        priorities.includes(body.priority),
    );
    check(
      !(body.status === 'Resolved' && active.includes(t.return_status)),
      409,
      'Complete or decline the return first.',
    );
    if (body.owner !== null)
      check(
        Number.isSafeInteger(body.owner) &&
          db.prepare("SELECT 1 FROM users WHERE enabled=1 AND role!='Viewer' AND id=?").get(body.owner),
        409,
        'Choose an active teammate.',
      );
    const note = body.note ? message(body.note) : '';
    if (note)
      db.prepare('INSERT INTO notes(ticket_id,actor,body,at) VALUES (?,?,?,?)').run(id, user.id, note, now);
    db.prepare('UPDATE tickets SET owner=?,priority=?,status=?,updated=?,version=version+1 WHERE id=?').run(
      body.owner,
      body.priority,
      body.status,
      now,
      id,
    );
    record(db, user.id, 'Updated ticket · ' + body.status, 'TKT-' + id, t.order_id);
  }
  return { id };
}
function requestReturn(db, user, body) {
  const o = row(db, 'SELECT * FROM orders WHERE id=?', body.orderId);
  const { options } = links(db, o);
  const qty = body.quantity;
  check(
    Number.isSafeInteger(qty) && qty > 0 && qty <= options.available,
    409,
    'Review the available fulfilled units and any pending return.',
  );
  check(reasons.includes(body.reason), 400, 'Choose a return reason.');
  // Allocate whole cents cumulatively. A final partial return receives the remainder.
  const share = (n) => Number((BigInt(o.cents) * BigInt(n)) / BigInt(o.quantity));
  const cents = share(options.used + qty) - share(options.used);
  check(cents > 0, 400, 'Choose a larger quantity for a credit of at least one cent.');
  const now = Date.now();
  const tid =
    body.ticketId ??
    ticket(db, user, null, {
      orderId: o.id,
      subject: 'Return for ORD-' + o.id,
      request: body.reason,
      priority: 'Normal',
    }).id;
  const t = row(db, ticketRows + ' WHERE t.id=?', tid);
  check(
    t.customer_id === o.customer_id && t.order_id === o.id && t.status !== 'Resolved' && !t.return_id,
    409,
    'Choose an open ticket for this exact order without an existing return.',
  );
  const id = db
    .prepare(
      "INSERT INTO returns(order_id,ticket_id,reason,quantity,cents,status,updated) VALUES(?,?,?,?,?,'Requested',?)",
    )
    .run(o.id, tid, body.reason, qty, cents, now).lastInsertRowid;
  db.prepare("UPDATE tickets SET status='In progress',updated=?,version=version+1 WHERE id=?").run(
    now,
    tid,
  );
  record(db, user.id, 'Requested ' + units(qty) + ' · ' + body.reason, 'RET-' + id, o.id);
  return { id };
}
function processReturn(db, user, id, body) {
  const r = row(db, returnRows + ' WHERE r.id=?', id);
  current(r, body);
  check(active.includes(r.status), 409, 'This return is already closed.');
  let { status, flag, decline, disposition } = r;
  const now = Date.now();
  let action;
  switch (body.op) {
    case 'flag':
      check(!flag && flags.includes(body.reason));
      flag = body.reason;
      action = 'Flagged · ' + flag;
      break;
    case 'clear':
      check(flag);
      flag = '';
      action = 'Cleared flag';
      break;
    case 'decline':
      check(status === 'Requested', 409, 'Received returns cannot be declined.');
      check(declines.includes(body.reason));
      status = 'Declined';
      decline = body.reason;
      flag = '';
      action = 'Declined · ' + decline;
      break;
    case 'receive': {
      check(!flag && status === 'Requested', 409, 'Review the status and clear any flags first.');
      disposition = body.disposition;
      check(['Restock', 'Write-off'].includes(disposition));
      const item = row(db, 'SELECT * FROM items WHERE id=?', r.item_id);
      if (disposition === 'Restock') {
        check(item.stock !== null, 409, 'Set the opening inventory count before restocking.');
        movement(db, user, item, r.quantity, 'Restocked return', r.order_id, r.id);
      }
      status = 'Credit due';
      action =
        disposition === 'Restock' ? 'Restocked ' + units(r.quantity) : 'Wrote off ' + units(r.quantity);
      break;
    }
    case 'credit':
      allow(user, 'billing');
      check(!flag && status === 'Credit due', 409, 'Receive the return and clear any flags first.');
      db.prepare('INSERT INTO credits(return_id,actor,at) VALUES(?,?,?)').run(id, user.id, now);
      status = 'Credited';
      action = 'Issued customer credit';
      break;
    default:
      check(false);
  }
  db.prepare(
    'UPDATE returns SET flag=?,decline=?,status=?,disposition=?,version=version+1,updated=? WHERE id=?',
  ).run(flag, decline, status, disposition, now, id);
  const ticketStatus =
    status === 'Credited' || status === 'Declined'
      ? 'Resolved'
      : status === 'Credit due'
        ? 'Waiting'
        : 'In progress';
  db.prepare('UPDATE tickets SET status=?,updated=?,version=version+1 WHERE id=?').run(
    ticketStatus,
    now,
    r.ticket_id,
  );
  record(db, user.id, action, 'RET-' + id, r.order_id);
  return { id };
}

export function write(db, user, kind, id, body) {
  allow(user, 'orders');
  if (kind === 'customers') return profile(db, user, id, body);
  if (kind === 'inventory') return count(db, user, id, body);
  if (kind === 'tickets') return ticket(db, user, id, body);
  if (kind === 'returns') return id ? processReturn(db, user, id, body) : requestReturn(db, user, body);
  check(false, 404, 'Unknown record.');
}
