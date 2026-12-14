// An accepted event drives the case, inventory movement and credit ledger together.
import { can } from './access-model.mjs?v=4.0.0-alpha.20';

export const reasons = [
  'No longer needed',
  'Damaged in transit',
  'Wrong item',
  'Product fault',
  'Ordered by mistake',
];
export const flags = [
  'Missing parcel',
  'Quantity mismatch',
  'Serial number mismatch',
  'Credit review needed',
];
export const declines = ['Request withdrawn', 'Outside return window', 'Item not eligible'];
export const states = ['Requested', 'Credit due', 'Credited', 'Declined'];
export const isOpen = (r) => r.status === 'Requested' || r.status === 'Credit due';
export const iso = (time) => new Date(time).toISOString().slice(0, 10);
export const byId = (rows, id) => rows.find((r) => r.id === id);
export const orderCases = (data, id) => data.returns.filter((r) => r.order === id);
export const available = (data, o) =>
  o?.status === 'Fulfilled'
    ? o.quantity - orderCases(data, o.id).reduce((n, r) => n + (r.status === 'Declined' ? 0 : r.quantity), 0)
    : 0;
export const nextId = (data, order) => 'RET-' + order.slice(4) + '-' + (orderCases(data, order).length + 1);
export function exception(r, now = Date.now()) {
  if (!isOpen(r)) return '';
  if (r.flag) return r.flag;
  if (r.status === 'Requested' && now - r.steps[0].at >= 7 * 86400000) return 'Receipt overdue';
  if (r.status === 'Credit due' && now - r.steps.find((e) => e.op === 'receive').at >= 2 * 86400000)
    return 'Credit overdue';
  return '';
}
export function allowed(role, op, data) {
  if (op === 'request' || op === 'decline') return can(role, 'tickets', data);
  if (op === 'receive') return can(role, 'orders', data);
  if (op === 'credit') return can(role, 'billing', data);
  return ['flag', 'clear'].includes(op) && ['tickets', 'orders', 'billing'].some((k) => can(role, k, data));
}
export function matchingTicket(t, o) {
  return t.customer === o.customer && (!t.order || t.order === o.id) && t.status !== 'Resolved';
}
function check(ok, message) {
  if (!ok) throw Error(message || 'This return has changed. Close the dialog and review the case again.');
}
export function applyReturn(data, cmd, at, actor) {
  const { op, id, reason } = cmd;
  const day = iso(at);
  let row = byId(data.returns, id),
    title;
  if (op === 'request') {
    const order = byId(data.orders, cmd.order);
    check(order && order.status === 'Fulfilled', 'Choose a fulfilled order.');
    check(
      !row && id === nextId(data, order.id),
      'Another return was created for this order. Reopen the form to check the remaining quantity.',
    );
    check(
      Number.isSafeInteger(cmd.quantity) && cmd.quantity > 0 && cmd.quantity <= available(data, order),
      'Choose a quantity within the remaining units.',
    );
    check(reasons.includes(reason), 'Choose a return reason.');
    const product = byId(data.inventory, order.product);
    const unit = order.total / order.quantity;
    check(product && Number.isSafeInteger(unit) && unit > 0, 'The original unit price is unavailable.');
    let ticket = byId(data.tickets, cmd.ticket);
    if (cmd.ticket)
      check(
        ticket && matchingTicket(ticket, order),
        'Choose an unresolved ticket from this customer for the same order.',
      );
    else {
      ticket = {
        id: 'TKT-R' + id.slice(4),
        customer: order.customer,
        subject: 'Return request for ' + product.name,
        date: day,
        priority: 'Normal',
        status: 'Open',
        owner: 'Unassigned',
        messages: [],
        request: reason + ' · ' + cmd.quantity + ' of ' + order.quantity + ' units.',
      };
      data.tickets.push(ticket);
    }
    ticket.order = order.id;
    row = {
      id,
      name: product.name,
      customer: order.customer,
      order: order.id,
      ticket: ticket.id,
      sku: product.id,
      quantity: cmd.quantity,
      unit,
      amount: unit * cmd.quantity,
      reason,
      status: 'Requested',
      opened: day,
      received: '',
      credited: '',
      restocked: 0,
      writtenOff: 0,
      credit: '',
      issued: 0,
      flag: '',
      steps: [],
    };
    data.returns.unshift(row);
    title = 'Return requested';
  } else {
    check(row && isOpen(row) && cmd.version === row.steps.length);
    const item = byId(data.inventory, row.sku);
    switch (op) {
      case 'flag':
        check(!row.flag && flags.includes(reason), 'Select a new issue.');
        row.flag = reason;
        title = 'Flagged for review · ' + reason;
        break;
      case 'clear':
        check(row.flag);
        title = 'Cleared issue · ' + row.flag;
        row.flag = '';
        break;
      case 'decline':
        check(row.status === 'Requested' && declines.includes(reason));
        row.status = 'Declined';
        row.flag = '';
        title = 'Return declined · ' + reason;
        break;
      case 'receive': {
        check(!row.flag && row.status === 'Requested' && item);
        check(['Restock', 'Write-off'].includes(cmd.disposition), 'Choose how to handle the returned units.');
        const restock = cmd.disposition === 'Restock';
        row.restocked = restock ? row.quantity : 0;
        row.writtenOff = restock ? 0 : row.quantity;
        item.stock += row.restocked;
        row.received = day;
        row.status = 'Credit due';
        title =
          'Received · ' +
          (restock ? 'Restocked ' : 'Wrote off ') +
          row.quantity +
          (row.quantity === 1 ? ' unit' : ' units');
        break;
      }
      case 'credit': {
        check(!row.flag && row.status === 'Credit due' && row.received && !row.credit);
        const credit = 'CR-' + id.slice(4);
        check(!byId(data.credits, credit));
        data.credits.unshift({
          id: credit,
          caseId: id,
          customer: row.customer,
          order: row.order,
          ticket: row.ticket,
          amount: row.amount,
          date: day,
        });
        row.status = 'Credited';
        row.credit = credit;
        row.issued = row.amount;
        row.credited = day;
        title = 'Customer credit issued · ' + credit;
        break;
      }
      default:
        throw Error('Unknown return action.');
    }
  }
  row.steps.push({ op, title, at, actor });
  row.updated = at;
  return row;
}
export function seedReturns(data, anchor) {
  data.returns = [];
  data.credits = [];
  Object.assign(byId(data.tickets, 'TKT-706'), {
    order: 'ORD-4183',
    subject: 'Return one of two desk lights',
    request:
      'We ordered two desk lights for the studio and only need one. The second is unopened. Can we send it back for account credit?',
  });
  const base = Date.parse(anchor + 'T00:00:00Z');
  // Historical receipts are already reflected in the starting balances.
  const opening = data.inventory.map((r) => r.stock);
  for (const [orderNo, age, qty, reason, disposition, finish] of [
    [4150, 34, 1, 1, 'Write-off', 'credit'],
    [4169, 16, 2, 2, 'Restock', 'credit'],
    [4173, 12, 1, 0, 'Restock', 'credit'],
    [4184, 9, 1, 1],
    [4179, 6, 1, 3, 'Write-off'],
    [4181, 4, 1, 4, null, 'decline'],
    [4174, 2, 2, 2, 'Restock'],
    [4185, 1, 1, 0, null, 'flag'],
    [4170, 0, 1, 4],
  ]) {
    const order = 'ORD-' + orderNo;
    const id = nextId(data, order),
      at = base - age * 86400000;
    const row = applyReturn(
      data,
      { op: 'request', id, order, quantity: qty, reason: reasons[reason] },
      at,
      'Support',
    );
    if (disposition)
      applyReturn(data, { op: 'receive', id, version: 1, disposition }, at + 86400000, 'Member');
    if (finish)
      applyReturn(
        data,
        { op: finish, id, version: row.steps.length, reason: finish === 'flag' ? flags[1] : declines[0] },
        at + (finish === 'credit' ? 2 : 1) * 86400000,
        finish === 'credit' ? 'Billing' : 'Support',
      );
    if (!isOpen(row)) byId(data.tickets, row.ticket).status = 'Resolved';
  }
  data.inventory.forEach((r, i) => (r.stock = opening[i]));
}
export function returnRows(data, q) {
  const query = (q.search || '').trim().toLowerCase();
  return data.returns
    .filter(
      (r) =>
        (!q.status || q.status === r.status) &&
        (!q.exceptions || exception(r)) &&
        (!q.customer || r.customer === q.customer) &&
        (!q.sku || r.sku === q.sku) &&
        (!query ||
          [
            r.id,
            r.ticket,
            r.order,
            r.sku,
            r.name,
            r.reason,
            r.credit,
            exception(r),
            r.customer,
            byId(data.customers, r.customer)?.name,
          ]
            .join(' ')
            .toLowerCase()
            .includes(query)),
    )
    .sort((a, b) => b.updated - a.updated);
}
