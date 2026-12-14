import { can } from '../nalika/js/workspace/access-model.mjs';

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function check(value, status = 400, message = 'Check the submitted fields.') {
  if (!value) throw new Problem(status, message);
}
export function text(value, limit = 100) {
  check(
    typeof value === 'string' && value.trim() && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value),
  );
  return value.trim();
}

export function record(db, actor, action, subject, orderId = null) {
  db.prepare('INSERT INTO history(actor,action,subject,order_id,at) VALUES (?,?,?,?,?)').run(
    actor,
    action,
    subject,
    orderId,
    Date.now(),
  );
}

export function allow(user, capability) {
  check(can(user.role, capability), 403, 'Your role cannot perform this action.');
}
