import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, FileText, Send } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useToast } from '../context';
import { Avatar, Confirm, Empty, Field, Modal, Skeleton, fmtDate, todayISO, useFetch } from './ui';

function ExamForm({ open, exam, groupId, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setF({ title: exam?.title || '', date: exam?.date || todayISO(), maxScore: exam?.maxScore || 100 });
  }, [open, exam]);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = exam ? await api.put(`/exams/${exam.id}`, f) : await api.post(`/groups/${groupId}/exams`, f);
      toast.success(exam ? t('Imtihon yangilandi') : t("Imtihon qo'shildi"));
      onSaved(saved); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={exam ? t('Imtihonni tahrirlash') : t('Yangi imtihon')}
      subtitle={t('Natija kiritilganda ota-onaga Telegram orqali xabar boradi')}
      footer={<><button className="btn btn-secondary" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary" form="exam-form" disabled={saving}>{saving ? <span className="spinner" /> : t('Saqlash')}</button></>}>
      <form id="exam-form" className="form-grid" onSubmit={submit}>
        <Field label={t('Imtihon nomi *')} className="full">
          <input className="input" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t('Masalan: Oylik nazorat ishi')} required autoFocus />
        </Field>
        <Field label={t('Sana')}><input className="input" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
        <Field label={t('Maksimal ball')}><input className="input num" type="number" min={1} max={1000} value={f.maxScore || ''} onChange={(e) => setF({ ...f, maxScore: e.target.value })} required /></Field>
      </form>
    </Modal>
  );
}

const ringColor = (p) => (p >= 85 ? 'var(--present-solid)' : p >= 60 ? 'var(--excused-solid)' : 'var(--absent-solid)');

function ScoreInput({ value, max, onSave }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  const commit = () => {
    const next = v === '' ? null : Number(v);
    if (next === (value ?? null)) return;
    if (next != null && (Number.isNaN(next) || next < 0 || next > max)) { setV(value ?? ''); return onSave(undefined, t("Ball 0 dan {0} gacha bo'lsin", max)); }
    onSave(next);
  };
  return (
    <input className="input score-input" inputMode="decimal" value={v} placeholder="—" aria-label={t('Ball')}
      onChange={(e) => setV(e.target.value.replace(',', '.'))} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); } }} />
  );
}

export default function Exams({ groupId, refreshKey, onOpenStudent }) {
  const toast = useToast();
  const exams = useFetch(() => api.get(`/groups/${groupId}/exams`), [groupId, refreshKey]);
  const students = useFetch(() => api.get(`/students?groupId=${groupId}`), [groupId, refreshKey]);
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState({ open: false, exam: null });
  const [del, setDel] = useState(null);

  const list = exams.data || [];
  const exam = list.find((e) => e.id === sel) || list[0];

  const rows = useMemo(() => {
    if (!exam || !students.data) return [];
    const scored = Object.entries(exam.results).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    return students.data.map((s) => {
      const score = exam.results[s.id] ?? null;
      const idx = scored.findIndex(([id]) => id === s.id);
      return { ...s, score, rank: idx >= 0 ? idx + 1 : null, pct: score != null ? Math.round((score / exam.maxScore) * 100) : null };
    }).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || a.name.localeCompare(b.name));
  }, [exam, students.data]);

  const saveScore = async (studentId, score, err) => {
    if (err) return toast.error(err);
    try {
      const updated = await api.put(`/exams/${exam.id}/results`, { studentId, score });
      exams.setData((l) => l.map((e) => (e.id === updated.id ? updated : e)));
      if (score != null) toast.success(t('Ball saqlandi'));
    } catch (e) { toast.error(e.message); }
  };

  const remove = async () => {
    try {
      await api.del(`/exams/${del.id}`);
      exams.setData((l) => l.filter((e) => e.id !== del.id));
      toast.success(t("Imtihon o'chirildi"));
      setDel(null); setSel(null);
    } catch (e) { toast.error(e.message); }
  };

  if (exams.loading) return <div className="card" style={{ padding: 20 }}><Skeleton h={260} /></div>;

  return (
    <>
      {!list.length ? (
        <div className="card">
          <Empty icon={FileText} title={t("Hali imtihon yo'q")} text={t("Imtihon yarating va har bir o'quvchining balini kiriting — ota-onaga natija darhol boradi.")}
            action={<button className="btn btn-primary" onClick={() => setForm({ open: true, exam: null })}><Plus size={16} />{t("Imtihon qo'shish")}</button>} />
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 320px) minmax(0, 1fr)', alignItems: 'start' }} data-exams-grid>
          <div className="stack-v" style={{ gap: 10 }}>
            <button className="btn btn-primary" onClick={() => setForm({ open: true, exam: null })}><Plus size={16} />{t('Yangi imtihon')}</button>
            {list.map((e) => {
              const pct = e.avg != null ? Math.round((e.avg / e.maxScore) * 100) : 0;
              return (
                <div key={e.id} className={`card exam-card ${exam?.id === e.id ? 'active' : ''}`} onClick={() => setSel(e.id)} role="button" tabIndex={0}
                  onKeyDown={(k) => k.key === 'Enter' && setSel(e.id)}>
                  <div className="pct-ring" style={{ '--p': pct, '--ring': ringColor(pct) }}>{e.avg != null ? `${pct}%` : '—'}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 750, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.title}</div>
                    <div className="subtle" style={{ fontSize: 12.5 }}>{t('{0} · max {1} · {2}/{3} natija', fmtDate(e.date), e.maxScore, e.resultCount, students.data?.length ?? '…')}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {exam && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="journal-head">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{exam.title}</div>
                  <div className="subtle" style={{ fontSize: 13 }}>{t('{0} · Maksimal ball: {1}', fmtDate(exam.date), exam.maxScore)}</div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  {exam.avg != null && <span className="badge primary">{t("O'rtacha: {0}", exam.avg)}</span>}
                  {exam.best != null && <span className="badge present">{t('Eng yuqori: {0}', exam.best)}</span>}
                  <button className="icon-btn sm" onClick={() => setForm({ open: true, exam })} aria-label={t('Tahrirlash')}><Pencil size={15} /></button>
                  <button className="icon-btn sm" onClick={() => setDel(exam)} aria-label={t("O'chirish")}><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="row subtle" style={{ gap: 8, padding: '10px 20px', fontSize: 12.5, background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                <Send size={13} style={{ color: 'var(--tg)' }} />{t('Ballni yozib Enter bosing — ota-onaga natija Telegram orqali boradi')}
              </div>
              {!students.data ? <div style={{ padding: 20 }}><Skeleton h={200} /></div> : rows.map((r) => (
                <div key={r.id} className="row" style={{ padding: '10px 20px', borderBottom: '1px solid var(--border)', gap: 12 }}>
                  <span className={`rank-num ${r.rank && r.rank <= 3 ? `r${r.rank}` : ''}`}>{r.rank ?? '–'}</span>
                  <button className="person" style={{ border: 0, background: 'none', padding: 0, flex: 1, textAlign: 'left', minWidth: 0 }} onClick={() => onOpenStudent(r.id)}>
                    <Avatar name={r.name} size="sm" /><span className="pname" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                  </button>
                  {r.pct != null && <div className="pct-ring hide-sm" style={{ '--p': r.pct, '--ring': ringColor(r.pct), width: 40, height: 40, fontSize: 11 }}>{r.pct}%</div>}
                  <ScoreInput value={r.score} max={exam.maxScore} onSave={(v, err) => saveScore(r.id, v, err)} />
                  <span className="subtle num hide-sm" style={{ width: 40 }}>/ {exam.maxScore}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <ExamForm open={form.open} exam={form.exam} groupId={groupId} onClose={() => setForm({ open: false, exam: null })}
        onSaved={(e) => { exams.setData((l) => { const ex = (l || []).some((x) => x.id === e.id); return ex ? l.map((x) => (x.id === e.id ? e : x)) : [e, ...(l || [])].sort((a, b) => b.date.localeCompare(a.date)); }); setSel(e.id); }} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title={t("Imtihonni o'chirish")} text={del && t("\"{0}\" va uning barcha natijalari o'chiriladi.", del.title)} />
    </>
  );
}
