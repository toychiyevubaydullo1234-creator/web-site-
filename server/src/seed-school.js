import { data, isoDate, makeLogin, today, uid } from './db.js';
import { bells, buildTimetable, coursesOf, isHoliday, lessonsOf, planFor, termAt, termRange, weekday } from './school.js';
import { nextReceipt, setFee, thisMonth } from './billing.js';

/** Namunaviy maktab: ikki sinf, jadval, uch haftalik jurnal, bir ota-ona (farzandlari ikki xil sinfda) */

const TOPICS = {
  Matematika: ["Oddiy kasrlarni qo'shish", 'Kasrlarni ayirish', "O'nli kasrlar", 'Foiz', "Tenglamalar yechish", 'Masalalar yechish'],
  'Ingliz tili': ['Present Simple', 'My family', 'Daily routine', 'Present Continuous', 'Food and drinks', 'Reading: London'],
  'Ona tili': ["So'z turkumlari", 'Ot', 'Sifat', 'Gap bo\'laklari', 'Uyushiq bo\'laklar', 'Insho yozish'],
  Algebra: ['Kvadrat tenglama', 'Viyet teoremasi', 'Funksiya grafigi', 'Tengsizliklar', 'Progressiyalar', 'Takrorlash'],
  Fizika: ["Om qonuni", 'Elektr zanjir', 'Tok kuchi', 'Qarshilik', 'Laboratoriya ishi', 'Masalalar yechish'],
};
const HOMEWORK = ['24-mashq', "Mavzuni o'qib kelish, 3-savolga javob", '56–58-misollar', "Yangi so'zlarni yodlash", 'Konspekt yozish', ''];

const COINS = [["Uy vazifasi a'lo", 3], ['Darsda faol', 2], ['Yordam berdi', 4], ['Kechikdi', -1], ['Ijodiy ish', 5]];

// Har sinfda haqiqiy sinfdagidek ko'p o'quvchi: jurnal, tabel va reyting ko'rsatishda to'la ko'rinadi.
// Yangilari ro'yxat oxirida: oldingi o'quvchilarning o'tgan kunlardagi baho va davomatlari o'zgarmaydi
// (bugun hali belgilanmagan ikki kishi esa har doim ro'yxat oxiridagilar)
const PUPILS = [
  [['Sarvinoz Olimova', 'Nargiza Olimova'], ['Asadbek Tursunov', 'Dilshod Tursunov'], ['Mubina Rasulova', 'Shahnoza Rasulova'], ['Ibrohim Qosimov', 'Aziz Qosimov'],
    ['Soliha Nematova', 'Zulfiya Nematova'], ['Umar Haydarov', 'Bobur Haydarov'], ['Zaynab Yoqubova', 'Nilufar Yoqubova'], ['Muhammadali Sattorov', 'Jahongir Sattorov'],
    ['Asilbek Rahmatullayev', 'Feruza Rahmatullayeva'], ['Mohinur Shukurova', 'Ilhom Shukurov'], ['Sarvarbek Ochilov', 'Mavluda Ochilova'], ['Laylo Murodova', 'Akrom Murodov'],
    ['Abdurahmon Jalilov', 'Dilorom Jalilova'], ['Oysha Sultonova', 'Davron Sultonov'], ['Javlonbek Hasanov', 'Barno Hasanova'], ['Sevinch Islomova', 'Farhod Islomov'],
    ['Doniyor Zokirov', 'Nigora Zokirova'], ['Robiya Davronova', 'Shoira Davronova']],
  [['Shohruh Olimov', 'Nargiza Olimova'], ['Durdona Ismoilova', 'Kamol Ismoilov'], ['Jaloliddin Umarov', 'Munira Umarova'], ['Ruxshona Azimova', 'Sanjar Azimov'],
    ['Behruz Norboyev', 'Gavhar Norboyeva'], ['Malika Fayzullayeva', 'Otabek Fayzullayev'],
    ['Temurbek Valiyev', 'Gulchehra Valiyeva'], ['Kamronbek Ahmedov', 'Ravshan Ahmedov'], ['Sherali Begmatov', 'Gulnoza Begmatova'], ['Maftuna Ismatova', 'Erkin Ismatov'],
    ['Bilol Mahkamov', 'Dildora Mahkamova'], ['Shahrizoda Normatova', 'Botirjon Normatov'], ['Azizbek Sharipov', 'Malohat Sharipova'], ['Sitora Ermatova', 'Jamshid Ermatov'],
    ['Ozodbek Tojiboyev', 'Kumush Tojiboyeva'], ['Hilola Bakirova', 'Nodir Bakirov']],
];

export function seedSchool({ staffHash, demoHash, now, english, math }) {
  const homeroom = { id: uid(), role: 'teacher', name: 'Gulbahor Sodiqova', username: 'gulbahor', phone: '+998 97 444 20 10', subject: 'Ona tili', passwordHash: staffHash, createdAt: now };
  data.users.push(homeroom);
  const teachers = { Matematika: math, Algebra: math, Geometriya: math, 'Ingliz tili': english, 'Ona tili': homeroom, Adabiyot: homeroom };

  const classes = [
    { id: uid(), kind: 'class', grade: 5, letter: 'A', name: '5-A', room: '12-xona', color: 'sky', teacherId: homeroom.id, subject: '', schedule: '', createdAt: now },
    { id: uid(), kind: 'class', grade: 9, letter: 'B', name: '9-B', room: '24-xona', color: 'violet', teacherId: math.id, subject: '', schedule: '', createdAt: now },
  ];
  data.groups.push(...classes);

  const days = [];
  for (let i = 20; i >= 0; i--) {
    const date = isoDate(new Date(Date.now() - i * 864e5));
    if (weekday(date) <= 5 && !isHoliday(date)) days.push(date);
  }
  const month = thisMonth();

  classes.forEach((g, gi) => {
    setFee(g, gi ? 2800000 : 2400000);
    for (const [subject, hours] of planFor(g.grade)) data.courses.push({ id: uid(), groupId: g.id, subject, hours, teacherId: teachers[subject]?.id || null, createdAt: now });
    buildTimetable(g.id);

    const pupils = PUPILS[gi].map(([name, parentName], i) => {
      const s = {
        id: uid(), name, groupId: g.id, phone: '', parentName, parentPhone: `+998 9${(i + gi) % 10} ${310 + i * 9} ${40 + i} ${50 + i}`,
        birthDate: '', note: '', coins: 0, parents: [], createdAt: now, passwordHash: demoHash,
      };
      s.login = makeLogin(name);
      data.students.push(s);
      return s;
    });

    days.forEach((date, d) => {
      const missing = new Set(pupils.filter((_, i) => (i * 5 + d * 3 + gi) % 17 === 0).map((s) => s.id));
      pupils.forEach((s, i) => {
        if (date === today() && i > pupils.length - 3) return; // bugungi davomat hali to'liq emas
        data.attendance.push({ id: uid(), studentId: s.id, groupId: g.id, date, status: missing.has(s.id) ? (i % 2 ? 'excused' : 'absent') : 'present', note: '', by: g.teacherId, updatedAt: `${date}T04:00:00.000Z` });
        if (missing.has(s.id) || date === today()) return;
        data.activity.push({ id: uid(), studentId: s.id, groupId: g.id, date, score: 3 + ((i * 2 + d) % 3), by: g.teacherId, updatedAt: `${date}T09:00:00.000Z` });
        if ((i * 2 + d + gi) % 3) return;
        const [reason, amount] = COINS[(i + d) % COINS.length];
        if (s.coins + amount < 0) return;
        s.coins += amount;
        data.coinTx.push({ id: uid(), studentId: s.id, groupId: g.id, amount, reason, teacherId: g.teacherId, createdAt: `${date}T09:00:00.000Z` });
      });
      const done = new Set();
      for (const l of lessonsOf(g.id, weekday(date))) {
        if (done.has(l.courseId) || (date === today() && l.n > 2)) continue;
        done.add(l.courseId);
        const c = data.courses.find((x) => x.id === l.courseId);
        const k = data.journal.filter((x) => x.courseId === c.id).length;
        const test = k > 0 && k % 5 === 0;
        const marks = {}, at = {};
        pupils.forEach((s, i) => {
          if (missing.has(s.id)) return;
          const roll = (i * 13 + d * 7 + l.n * 5 + gi * 3) % 10;
          if (!test && roll > 4) return;
          marks[s.id] = [5, 4, 5, 3, 4, 5, 4, 4, 2, 5][(roll + i * 3 + k) % 10];
          at[s.id] = Math.floor(Date.parse(`${date}T${bells()[l.n - 1].to}:00+05:00`) / 1000);
        });
        data.journal.push({
          id: `${c.id}:${date}`, courseId: c.id, groupId: g.id, date, test, marks, at, by: c.teacherId || g.teacherId, updatedAt: `${date}T09:00:00.000Z`,
          topic: (TOPICS[c.subject] || [])[k % 6] || `${k + 1}-mavzu`, homework: HOMEWORK[(k + l.n) % HOMEWORK.length],
        });
      }
    });

    // O'tgan chorak baholari
    const { year, term } = termAt();
    if (term > 1) {
      const closed = Math.floor(Date.parse(`${termRange(year, term - 1).to}T09:00:00Z`) / 1000);
      for (const c of coursesOf(g.id)) {
        const grades = Object.fromEntries(pupils.map((s, i) => [s.id, [5, 4, 4, 5, 3][(i + c.subject.length) % 5]]));
        data.termGrades.push({ id: `${c.id}:${year}:${term - 1}`, courseId: c.id, groupId: g.id, year, term: term - 1, grades, at: Object.fromEntries(pupils.map((s) => [s.id, closed])) });
      }
    }

    // To'lovlar: to'liq, qisman, to'lanmagan
    const fee = g.fees[month];
    const pay = (s, amount, method) => data.payments.push({
      id: uid(), no: nextReceipt(), studentId: s.id, month, amount, method, paidAt: now, by: data.users[0].id,
    });
    pupils.forEach((s, i) => {
      if (i % 4 === 1) return;
      pay(s, i % 4 === 3 ? fee / 2 : fee, ['cash', 'visa', 'uzcard', 'app'][i % 4]);
    });
  });

  const kids = data.students.filter((s) => s.parentName === 'Nargiza Olimova');
  data.users.push({ id: uid(), role: 'parent', name: 'Nargiza Olimova', username: 'nargiza.o', phone: kids[0].parentPhone, childIds: kids.map((s) => s.id), passwordHash: demoHash, createdAt: now });

  data.news.push({ id: uid(), title: 'Ota-onalar majlisi', text: `Chorak yakuni bo'yicha majlis shu juma kuni soat 18:00 da, 12-xonada.`, scope: 'school', by: data.users[0].id, createdAt: now });
  data.settings.pay = { ...data.settings.pay, card: '8600 1234 5678 9012', cardOwner: 'INTERACTIVE EDUCATION', note: "Naqd pulni kassaga ham to'lash mumkin (1-qavat, 9:00–18:00)." };
}
