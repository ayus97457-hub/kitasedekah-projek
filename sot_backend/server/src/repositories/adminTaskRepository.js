import { pool } from '../config/db.js';

const TASK_SELECT = `
  SELECT t.id, t.title, t.description_text, t.assigned_to,
         u.full_name AS assigned_to_name, u.email AS assigned_to_email,
         t.assigned_role, t.priority, t.task_status, t.due_date,
         t.report_notes, t.created_by, c.full_name AS created_by_name,
         t.created_at, t.updated_at
  FROM admin_tasks t
  LEFT JOIN users u ON u.id = t.assigned_to
  LEFT JOIN users c ON c.id = t.created_by
`;

export async function findAllAdminTasks({ status, priority, assignedRole, q } = {}) {
  const conditions = [];
  const params = [];

  if (status && status !== 'Semua') {
    conditions.push('t.task_status = ?');
    params.push(status);
  }
  if (priority && priority !== 'Semua') {
    conditions.push('t.priority = ?');
    params.push(priority);
  }
  if (assignedRole && assignedRole !== 'Semua') {
    conditions.push('t.assigned_role = ?');
    params.push(assignedRole);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push(
      '(t.id LIKE ? OR t.title LIKE ? OR t.description_text LIKE ? OR u.full_name LIKE ?)'
    );
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `${TASK_SELECT}
     ${whereClause}
     ORDER BY FIELD(t.task_status, 'Baru', 'Dikerjakan', 'Selesai'),
              FIELD(t.priority, 'Tinggi', 'Sedang', 'Rendah'),
              t.created_at DESC`,
    params
  );
  return rows;
}

export async function findAdminTaskById(id) {
  const [rows] = await pool.execute(
    `${TASK_SELECT}
     WHERE t.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findLastAdminTaskId() {
  const [rows] = await pool.execute(
    `SELECT id
     FROM admin_tasks
     WHERE id LIKE 'TSK-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function insertAdminTask(task) {
  await pool.execute(
    `INSERT INTO admin_tasks (
       id, title, description_text, assigned_to, assigned_role,
       priority, task_status, due_date, report_notes, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      task.id,
      task.title,
      task.description_text || null,
      task.assigned_to || null,
      task.assigned_role || null,
      task.priority,
      task.task_status,
      task.due_date || null,
      task.report_notes || null,
      task.created_by || null,
    ]
  );
  return findAdminTaskById(task.id);
}

export async function updateAdminTaskById(id, fields) {
  await pool.execute(
    `UPDATE admin_tasks
     SET title = ?,
         description_text = ?,
         assigned_to = ?,
         assigned_role = ?,
         priority = ?,
         task_status = ?,
         due_date = ?,
         report_notes = ?
     WHERE id = ?`,
    [
      fields.title,
      fields.description_text || null,
      fields.assigned_to || null,
      fields.assigned_role || null,
      fields.priority,
      fields.task_status,
      fields.due_date || null,
      fields.report_notes || null,
      id,
    ]
  );
  return findAdminTaskById(id);
}

export async function deleteAdminTaskById(id) {
  const [result] = await pool.execute('DELETE FROM admin_tasks WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

export async function getAdminTaskCounts() {
  const [[row]] = await pool.execute(
    `SELECT
       COUNT(*) AS total_tasks,
       COUNT(CASE WHEN task_status = 'Baru' THEN 1 END) AS new_tasks,
       COUNT(CASE WHEN task_status = 'Dikerjakan' THEN 1 END) AS in_progress_tasks,
       COUNT(CASE WHEN task_status = 'Selesai' THEN 1 END) AS completed_tasks
     FROM admin_tasks`
  );
  return row;
}
