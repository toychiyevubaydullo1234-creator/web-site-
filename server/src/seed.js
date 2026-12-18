import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { data, save, uid, makeLogin, isoDate } from './db.js';
import { setFee, thisMonth } from './billing.js';
import { seedSchool } from './seed-school.js';

/** Birinchi ishga tushishda admin va (ixtiyoriy) namunaviy ma'lumotlar yaratadi */
export function seed() {
  if (data.users.length) return;

  // Kirish kaliti ham shu yerda yasaladi: bir vaqtda yoqilgan ikkinchi nusxa o'zinikini yasab, bunisini bekor qilmasin
  data.settings.jwtSecret ||= crypto.randomBytes(48).toString('hex');

  const now = new Date().toISOString();
  data.users.push({
    id: uid(), role: 'admin', name: 'Administrator',
    username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
    passwordHash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10),
    createdAt: now,
  });
  console.log(`👤 Admin yaratildi: ${process.env.ADMIN_USERNAME || 'admin'} / ${process.env.ADMIN_PASSWORD || 'admin123'}`);

  if (String(process.env.SEED_DEMO ?? 'true') !== 'true') return save();

  const teacher = {
    id: uid(), role: 'teacher', name: 'Dilnoza Karimova', username: 'teacher',
    phone: '+998 90 123 45 67', subject: 'Ingliz tili',
    passwordHash: bcrypt.hashSync('teacher123', 10), createdAt: now,
  };
  const teacher2 = {
    id: uid(), role: 'teacher', name: 'Jasur Rahimov', username: 'jasur',
    phone: '+998 93 765 43 21', subject: 'Matematika',
    passwordHash: bcrypt.hashSync('teacher123', 10), createdAt: now,
  };
  data.users.push(teacher, teacher2);

  const groups = [
    { id: uid(), name: 'IELTS Foundation', subject: 'Ingliz tili', schedule: 'Du / Cho / Ju · 14:00', room: '201-xona', color: 'indigo', teacherId: teacher.id, createdAt: now },
    { id: uid(), name: 'Kids English A1', subject: 'Ingliz tili', schedule: 'Se / Pa / Sha · 10:00', room: '104-xona', color: 'pink', teacherId: teacher.id, createdAt: now },
    { id: uid(), name: 'Matematika Pro', subject: 'Matematika', schedule: 'Du / Cho / Ju · 16:00', room: '305-xona', color: 'teal', teacherId: teacher2.id, createdAt: now },
  ];
  data.groups.push(...groups);

  const names = [
    ['Aziza Toshmatova', 'Malika Toshmatova'], ['Bekzod Aliyev', 'Anvar Aliyev'],
    ['Sardor Usmonov', 'Gulnora Usmonova'], ['Madina Yusupova', 'Rustam Yusupov'],
    ['Javohir Ergashev', 'Nodira Ergasheva'], ['Shahzoda Qodirova', 'Botir Qodirov'],
    ['Otabek Nazarov', 'Feruza Nazarova'], ['Nilufar Saidova', 'Akmal Saidov'],
    ['Diyorbek Xolmatov', 'Zarina Xolmatova'], ['Sevara Mirzayeva', 'Ulugbek Mirzayev'],
    ['Islom Raximov', 'Dilfuza Raximova'], ['Kamola Abdullayeva', 'Sherzod Abdullayev'],
    ['Temur Sobirov', 'Lola Sobirova'], ['Gulshan Hamidova', 'Farrux Hamidov'],
    ['Abdulloh Karimov', 'Mohira Karimova'], ['Zilola Jo\'rayeva', 'Baxtiyor Jo\'rayev'],
    ['Amir Toshmatov', 'Malika Toshmatova'],
  ];
  const reasons = ['Uy vazifasi a\'lo', 'Darsda faol', 'Testdan 100%', 'Yordam berdi', 'Kechikdi', 'Uy vazifasi yo\'q'];

  const demoHash = bcrypt.hashSync('123456', 10);

  // so'nggi 3 hafta ichidagi dars kunlari
  const lessonDates = [];
  for (let i = 20; i >= 1; i--) {
    const d = new Date(Date.now() - i * 864e5);
    if (d.getDay() === 0) continue;
    if (i % 2 === 0) lessonDates.push(isoDate(d));
  }

  names.forEach(([name, parent], i) => {
    const g = groups[i % groups.length];
    const s = {
      id: uid(), name, groupId: g.id,
      phone: `+998 9${i % 10} ${100 + i * 7} ${10 + i} ${20 + i}`,
      parentName: parent, parentPhone: `+998 9${(i + 3) % 10} ${200 + i * 3} ${30 + i} ${40 + i}`,
      birthDate: '', note: '', coins: 0, parents: [], createdAt: now,
      passwordHash: demoHash,
    };
    s.login = makeLogin(name);
    data.students.push(s);

    const reliability = 0.6 + ((i * 37) % 40) / 100;
    lessonDates.forEach((date, k) => {
      const roll = ((i + 3) * (k + 7) * 31) % 100 / 100;
      const status = roll < reliability ? 'present' : roll < reliability + 0.15 ? 'excused' : 'absent';
      data.attendance.push({ id: uid(), studentId: s.id, groupId: g.id, date, status, note: '', by: g.teacherId, updatedAt: now });
      if (status === 'present') {
        data.activity.push({ id: uid(), studentId: s.id, groupId: g.id, date, score: 2 + ((i + k) % 4), by: g.teacherId, updatedAt: now });
        if ((i + k) % 3 === 0) {
          const idx = (i + k) % reasons.length;
          const amount = idx >= 4 ? -((i % 3) + 1) : ((i + k) % 5) + 2;
          data.coinTx.push({ id: uid(), studentId: s.id, groupId: g.id, amount, reason: reasons[idx], teacherId: g.teacherId, createdAt: `${date}T10:00:00.000Z` });
          s.coins += amount;
        }
      }
    });
    if (s.coins < 0) s.coins = 0;
  });

  // Ikki farzandli ota-ona: panelda ular orasida almashish ko'rinadi
  const kids = data.students.filter((s) => s.parentName === 'Malika Toshmatova');
  data.users.push({
    id: uid(), role: 'parent', name: 'Malika Toshmatova', username: 'malika.t',
    phone: kids[0].parentPhone, childIds: kids.map((s) => s.id), passwordHash: demoHash, createdAt: now,
  });

  // Narxlar va joriy oy to'lovi: har uchinchi o'quvchi hali to'lamagan
  const month = thisMonth();
  groups.forEach((g, i) => setFee(g, [600000, 450000, 500000][i]));
  data.students.forEach((s, i) => {
    if ((i + Math.floor(i / 3)) % 3) data.payments.push({ id: uid(), no: data.payments.length + 1, studentId: s.id, month, amount: groups[i % 3].fees[month], method: ['cash', 'uzcard', 'visa', 'app'][i % 4], paidAt: now, by: data.users[0].id });
  });

  // Imtihonlar
  groups.forEach((g, gi) => {
    const studs = data.students.filter((s) => s.groupId === g.id);
    [['Oylik nazorat ishi', lessonDates[2], 100], ['Mock test #1', lessonDates[lessonDates.length - 2], 50]].forEach(([title, date, max], k) => {
      const results = {};
      studs.forEach((s, i) => { results[s.id] = Math.round(max * (0.55 + (((i + 2) * (k + 3) * (gi + 5)) % 45) / 100)); });
      data.exams.push({ id: uid(), groupId: g.id, title, date, maxScore: max, results, by: g.teacherId, createdAt: now });
    });
  });

  // Sovg'alar katalogi
  data.rewards.push(
    { id: uid(), emoji: '✏️', title: "Brendli ruchka va daftar", description: "O'quv markaz logotipi tushirilgan to'plam", type: 'gift', cost: 15, stock: 30, createdAt: now },
    { id: uid(), emoji: '🍕', title: 'Pitsa kechasi', description: "Guruh bilan birga pitsa", type: 'privilege', cost: 40, stock: null, createdAt: now },
    { id: uid(), emoji: '🎧', title: 'Simsiz quloqchin', description: 'Bluetooth quloqchin', type: 'gift', cost: 120, stock: 3, createdAt: now },
    { id: uid(), emoji: '💸', title: "Keyingi oy to'loviga 10% chegirma", description: "Kurs to'lovidan chegirma", type: 'discount', cost: 60, stock: null, createdAt: now },
    { id: uid(), emoji: '🎓', title: "Bepul qo'shimcha dars", description: "O'qituvchi bilan 1 soatlik individual dars", type: 'privilege', cost: 25, stock: null, createdAt: now },
  );

  seedSchool({ staffHash: teacher.passwordHash, demoHash, now, english: teacher, math: teacher2 });

  console.log("🌱 Namunaviy ma'lumotlar qo'shildi (o'qituvchi: teacher / teacher123, ota-ona: malika.t / 123456, maktabdagi ota-ona: nargiza.o / 123456, o'quvchilar paroli: 123456)");
  save();
}
