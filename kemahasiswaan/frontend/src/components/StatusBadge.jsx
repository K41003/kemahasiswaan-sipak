import { STATUS } from '../utils/format.js';

export default function StatusBadge({ status }) {
  return <span className={`badge-status st-${status}`}>{STATUS[status] || status}</span>;
}
