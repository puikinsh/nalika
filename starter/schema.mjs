// Run inside the startup transaction. A v1 order keeps its original display strings.
export function upgrade(db, sample) {
  db.exec(`
  CREATE TABLE customers(
    id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, contact TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1
  ) STRICT;
  CREATE TABLE items(
    id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, stock INTEGER CHECK(stock >= 0),
    minimum INTEGER NOT NULL DEFAULT 5 CHECK(minimum >= 0), version INTEGER NOT NULL DEFAULT 1
  ) STRICT;
  ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES customers(id);
  ALTER TABLE orders ADD COLUMN item_id INTEGER REFERENCES items(id);
  CREATE INDEX customer_orders ON orders(customer_id,id);
  CREATE INDEX item_orders ON orders(item_id,id);
  CREATE TABLE tickets(
    id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
    order_id INTEGER REFERENCES orders(id), subject TEXT NOT NULL, request TEXT NOT NULL,
    owner INTEGER REFERENCES users(id), priority TEXT NOT NULL CHECK(priority IN ('Low','Normal','High','Urgent')),
    status TEXT NOT NULL CHECK(status IN ('Open','In progress','Waiting','Resolved')),
    updated INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
  ) STRICT;
  CREATE INDEX customer_tickets ON tickets(customer_id);
  CREATE INDEX order_tickets ON tickets(order_id);
  CREATE TABLE notes(
    id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets(id),
    actor INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX ticket_notes ON notes(ticket_id);
  CREATE TABLE returns(
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    ticket_id INTEGER NOT NULL UNIQUE REFERENCES tickets(id),
    reason TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), cents INTEGER NOT NULL CHECK(cents>0),
    status TEXT NOT NULL CHECK(status IN ('Requested','Credit due','Credited','Declined')),
    disposition TEXT CHECK(disposition IN ('Restock','Write-off')),
    flag TEXT NOT NULL DEFAULT '', decline TEXT NOT NULL DEFAULT '',
    updated INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
  ) STRICT;
  CREATE INDEX order_returns ON returns(order_id);
  CREATE UNIQUE INDEX open_return ON returns(order_id) WHERE status IN ('Requested','Credit due');
  CREATE TABLE credits(
    id INTEGER PRIMARY KEY, return_id INTEGER UNIQUE NOT NULL REFERENCES returns(id),
    actor INTEGER REFERENCES users(id), at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE movements(
    id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id),
    actor INTEGER NOT NULL REFERENCES users(id), order_id INTEGER REFERENCES orders(id),
    return_id INTEGER UNIQUE REFERENCES returns(id), reason TEXT NOT NULL, delta INTEGER NOT NULL,
    balance INTEGER NOT NULL CHECK(balance>=0), at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX item_movements ON movements(item_id,id);
 `);
  if (sample) {
    const customer = db.prepare('INSERT INTO customers(id,name,contact,email) VALUES(?,?,?,?)');
    const item = db.prepare('INSERT INTO items(id,name,stock,minimum) VALUES(?,?,?,?)');
    for (const c of sample.customers) customer.run(Number(c.id.slice(4)), c.name, c.contact, c.email);
    for (const p of sample.inventory) item.run(Number(p.id.slice(4)), p.name, p.stock, p.min);
  }
  // Only identical labels are grouped. An existing order is never replayed against stock.
  db.exec(`
   INSERT INTO customers(name) SELECT DISTINCT customer FROM orders ORDER BY customer ON CONFLICT(name) DO NOTHING;
   INSERT INTO items(name) SELECT DISTINCT product FROM orders ORDER BY product ON CONFLICT(name) DO NOTHING;
   UPDATE orders SET customer_id=(SELECT id FROM customers WHERE name=orders.customer),
                     item_id=(SELECT id FROM items WHERE name=orders.product);
 `);
  if (sample) seedCases(db, sample);
  db.exec('PRAGMA user_version=2');
}

function seedCases(db, data) {
  const insert =
    db.prepare(`INSERT INTO tickets(id,customer_id,order_id,subject,request,priority,status,updated)
   VALUES(?,?,?,?,?,?,?,?)`);
  const seed =
    db.prepare(`INSERT INTO returns(order_id,ticket_id,reason,quantity,cents,status,disposition,flag,decline,updated)
   VALUES(?,?,?,?,?,?,?,?,?,?)`);
  for (const t of data.tickets) {
    const r = data.returns.find((row) => row.ticket === t.id);
    const id = insert.run(
      t.id.startsWith('TKT-R') ? null : Number(t.id.slice(4)),
      Number(t.customer.slice(4)),
      t.order ? Number(t.order.slice(4)) : null,
      t.subject,
      t.request || '',
      t.priority,
      r ? (['Credited', 'Declined'].includes(r.status) ? 'Resolved' : 'In progress') : t.status,
      r?.updated ?? Date.parse(t.date),
    ).lastInsertRowid;
    if (!r) continue;
    const rid = seed.run(
      Number(r.order.slice(4)),
      id,
      r.reason,
      r.quantity,
      r.amount * 100,
      r.status,
      r.restocked ? 'Restock' : r.writtenOff ? 'Write-off' : null,
      r.flag,
      r.status === 'Declined' ? 'Request withdrawn' : '',
      r.updated,
    ).lastInsertRowid;
    if (r.status === 'Credited')
      db.prepare('INSERT INTO credits(return_id,at) VALUES (?,?)').run(rid, r.updated);
  }
}
