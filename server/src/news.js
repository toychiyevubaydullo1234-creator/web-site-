import { Router } from 'express';
import { data, isoDaysAgo, save, uid } from './db.js';
import { canAccessGroup, groupStudents, isClass, visibleGroups } from './services.js';
import * as tg from './telegram.js';

/*
 * E'lonlar: admin hammaga, faqat maktabga, faqat o'quv markazga yoki bitta guruhga (sinfga) yozadi; o'qituvchi o'z guruhiga.
 * O'quvchi va ota-ona bosh sahifada va qo'ng'iroqchada ko'radi, botga ulanganlarga Telegramda ham boradi.
 */

const SCOPES = ['all', 'school', 'center'];
const SHOW_DAYS = 14;

const groupOf = (id) => data.groups.find((g) => g.id === id && g.active !== false);

/** E'lon shu o'quvchiga tegishlimi */
export function isFor(n, s) {
  if (n.groupId) return n.groupId === s.groupId;
  if (n.scope === 'all') return true;
  const g = groupOf(s.groupId);
  return !!g && isClass(g) === (n.scope === 'school');
}

const view = (n) => ({ id: n.id, title: n.title, text: n.text, createdAt: n.createdAt, by: data.users.find((u) => u.id === n.by)?.name || '' });

/** Bosh sahifada: oxirgi 2 haftada chiqqanlari, ko'pi bilan 3 ta */
export const newsFor = (s) =>
  data.news.filter((n) => n.createdAt.slice(0, 10) >= isoDaysAgo(SHOW_DAYS) && isFor(n, s)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3).map(view);

const r = Router();
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const canManage = (user, n) => user.role === 'admin' || (n.by === user.id && n.groupId && canAccessGroup(user, n.groupId));
const staffView = (n, user) => ({ ...view(n), scope: n.groupId ? 'group' : n.scope, groupId: n.groupId || null, groupName: groupOf(n.groupId)?.name || '', canDelete: canManage(user, n) });

r.get('/', (req, res) => {
  const ids = new Set(visibleGroups(req.user).map((g) => g.id));
  res.json(data.news.filter((n) => req.user.role === 'admin' || !n.groupId || ids.has(n.groupId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100).map((n) => staffView(n, req.user)));
});

r.post('/', (req, res) => {
  const title = String(req.body.title ?? '').trim().slice(0, 100);
  const text = String(req.body.text ?? '').trim().slice(0, 1000);
  const { groupId, scope = 'all' } = req.body;
  if (!title) return bad(res, 'Sarlavhani yozing');
  if (groupId ? !groupOf(groupId) || !canAccessGroup(req.user, groupId) : req.user.role !== 'admin') return bad(res, "Bu guruhga ruxsatingiz yo'q", 403);
  if (!groupId && !SCOPES.includes(scope)) return bad(res, 'Kimga yuborishni tanlang');
  const n = { id: uid(), title, text, ...(groupId ? { groupId } : { scope }), by: req.user.id, createdAt: new Date().toISOString() };
  data.news.push(n);
  save();
  const students = (groupId ? groupStudents(groupId) : data.students.filter((s) => s.active !== false)).filter((s) => isFor(n, s));
  return res.status(201).json({ ...staffView(n, req.user), students: students.length, sent: tg.sendNews(students, n) });
});

r.delete('/:id', (req, res) => {
  const i = data.news.findIndex((n) => n.id === req.params.id);
  if (i < 0 || !canManage(req.user, data.news[i])) return bad(res, "E'lon topilmadi", 404);
  data.news.splice(i, 1);
  save();
  return res.json({ ok: true });
});

export default r;
