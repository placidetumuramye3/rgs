import { pool } from '../config/db.js';

const roles = (req) => req.auth?.roles ?? [];
const canManage = (req) => roles(req).some((role) => ['super_admin', 'school_admin'].includes(role));
const canManageFees = (req) => canManage(req) || roles(req).includes('accountant');
const canManageLibrary = (req) => canManage(req) || roles(req).includes('librarian');
const canManageHostel = (req) => canManage(req) || roles(req).includes('patron');
const bad = (res, message) => res.status(400).json({ message });

export async function getAcademics(_req, res, next) {
  try {
    const [[years], [terms], [classes], [subjects]] = await Promise.all([
      pool.execute('SELECT id, name, start_date AS startDate, end_date AS endDate, is_current AS isCurrent FROM academic_years ORDER BY start_date DESC'),
      pool.execute('SELECT t.id, t.name, t.start_date AS startDate, t.end_date AS endDate, ay.id AS academicYearId, ay.name AS academicYear FROM terms t JOIN academic_years ay ON ay.id = t.academic_year_id ORDER BY ay.start_date DESC, t.start_date'),
      pool.execute('SELECT c.id, c.name, c.level, c.smds_code_segment AS smdsCodeSegment, ay.id AS academicYearId, ay.name AS academicYear, COUNT(DISTINCT e.student_id) AS students FROM classes c LEFT JOIN academic_years ay ON ay.is_current = 1 LEFT JOIN student_enrollments e ON e.class_id = c.id AND e.academic_year_id = ay.id AND e.status = \'active\' GROUP BY c.id, c.name, c.level, c.smds_code_segment, ay.id, ay.name ORDER BY c.level, c.name'),
      pool.execute('SELECT id, subject_code AS code, name, description FROM subjects ORDER BY name'),
    ]);
    return res.json({ years, terms, classes, subjects });
  } catch (error) { return next(error); }
}

export async function createClass(req, res, next) {
  const baseName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const section = typeof req.body?.section === 'string' ? req.body.section.trim() : '';
  const level = typeof req.body?.level === 'string' ? req.body.level.trim() : '';
  const segment = typeof req.body?.smdsCodeSegment === 'string' ? req.body.smdsCodeSegment.trim().toUpperCase() : '';
  const name = section ? `${baseName} - ${section}` : baseName;
  if (!baseName || baseName.length > 80 || section.length > 40 || name.length > 80 || !level || level.length > 50 || !/^[A-Z0-9]{1,10}$/.test(segment)) {
    return bad(res, 'Enter a class name, level, and unique 1–10 character code using letters or numbers.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[duplicate]] = await connection.execute(
      'SELECT id FROM classes WHERE LOWER(name) = LOWER(?) AND LOWER(level) = LOWER(?) LIMIT 1 FOR UPDATE',
      [name, level]
    );
    if (duplicate) {
      await connection.rollback();
      return res.status(409).json({ message: 'A class with this name and level already exists.' });
    }
    const [result] = await connection.execute(
      'INSERT INTO classes (name, level, smds_code_segment) VALUES (?, ?, ?)',
      [name, level, segment]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'class_created', 'class', ?, JSON_OBJECT('name', ?, 'level', ?, 'smdsCodeSegment', ?), ?)`,
      [req.auth.userId, String(result.insertId), name, level, segment, req.ip]
    );
    await connection.commit();
    return res.status(201).json({ id: result.insertId, message: 'Class created.' });
  } catch (error) {
    await connection.rollback();
    if (error?.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That class code is already in use. Choose a different code.' });
    return next(error);
  } finally {
    connection.release();
  }
}

export async function getLibrary(_req, res, next) {
  try {
    const [[books], [loans], [students]] = await Promise.all([
      pool.execute(`SELECT b.id, b.isbn, b.title, b.author, b.category, b.copies_total AS copiesTotal,
                           GREATEST(b.copies_total - COUNT(CASE WHEN l.loan_status = 'borrowed' THEN 1 END), 0) AS copiesAvailable
                      FROM library_books b LEFT JOIN book_loans l ON l.book_id = b.id
                     GROUP BY b.id ORDER BY b.title`),
      pool.execute(`SELECT l.id, l.book_id AS bookId, l.student_id AS studentId, l.issued_at AS issuedAt,
                           l.due_at AS dueAt, l.returned_at AS returnedAt, l.loan_status AS status,
                           b.title AS bookTitle, CONCAT(s.first_name, ' ', s.last_name) AS studentName,
                           s.admission_number AS admissionNumber
                      FROM book_loans l JOIN library_books b ON b.id = l.book_id
                      JOIN students s ON s.id = l.student_id ORDER BY l.issued_at DESC LIMIT 300`),
      pool.execute("SELECT id, admission_number AS admissionNumber, CONCAT(first_name, ' ', last_name) AS fullName FROM students WHERE status = 'active' ORDER BY last_name, first_name"),
    ]);
    return res.json({ books, loans, students });
  } catch (error) { return next(error); }
}

export async function createLibraryBook(req, res, next) {
  try {
    if (!canManageLibrary(req)) return res.status(403).json({ message: 'You cannot manage library books.' });
    const { title, author, isbn, category, copiesTotal } = req.body ?? {};
    const copies = Number(copiesTotal);
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 200 || !Number.isInteger(copies) || copies < 1 || copies > 10000) return bad(res, 'Enter a title and a valid copy count.');
    const [result] = await pool.execute('INSERT INTO library_books (title, author, isbn, category, copies_total) VALUES (?, ?, ?, ?, ?)', [title.trim(), typeof author === 'string' ? author.trim() || null : null, typeof isbn === 'string' ? isbn.trim() || null : null, typeof category === 'string' ? category.trim() || null : null, copies]);
    return res.status(201).json({ id: result.insertId, message: 'Book added.' });
  } catch (error) { return next(error); }
}

export async function createBookLoan(req, res, next) {
  try {
    if (!canManageLibrary(req)) return res.status(403).json({ message: 'You cannot issue library books.' });
    const bookId = Number(req.body?.bookId); const studentId = Number(req.body?.studentId);
    const dueAt = req.body?.dueAt;
    if (!Number.isInteger(bookId) || !Number.isInteger(studentId) || typeof dueAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dueAt) || dueAt < new Date().toISOString().slice(0, 10)) return bad(res, 'Choose a book, student, and a future due date.');
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[book]] = await connection.execute('SELECT copies_total FROM library_books WHERE id = ? FOR UPDATE', [bookId]);
      const [[student]] = await connection.execute('SELECT id FROM students WHERE id = ? AND status = \'active\'', [studentId]);
      const [[{ borrowed }]] = await connection.query('SELECT COUNT(*) AS borrowed FROM book_loans WHERE book_id = ? AND loan_status = \'borrowed\'', [bookId]);
      if (!book || !student || Number(borrowed) >= Number(book.copies_total)) { await connection.rollback(); return res.status(409).json({ message: 'The student is unavailable or no copy is available.' }); }
      await connection.execute('INSERT INTO book_loans (book_id, student_id, issued_at, due_at, loan_status) VALUES (?, ?, CURDATE(), ?, \'borrowed\')', [bookId, studentId, dueAt]);
      await connection.commit(); return res.status(201).json({ message: 'Book issued.' });
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  } catch (error) { return next(error); }
}

export async function returnBook(req, res, next) {
  try {
    if (!canManageLibrary(req)) return res.status(403).json({ message: 'You cannot return library books.' });
    const [result] = await pool.execute("UPDATE book_loans SET loan_status = 'returned', returned_at = CURDATE() WHERE id = ? AND loan_status = 'borrowed'", [Number(req.params.id)]);
    return result.affectedRows ? res.json({ message: 'Book returned.' }) : res.status(404).json({ message: 'Active loan not found.' });
  } catch (error) { return next(error); }
}

export async function getFees(req, res, next) {
  try {
    const parent = roles(req).includes('parent') && !canManageFees(req);
    const userId = req.auth.userId;
    const [invoices] = await pool.execute(`SELECT i.id, i.invoice_number AS invoiceNumber, i.issued_on AS issuedOn, i.due_date AS dueDate,
         i.total_amount AS totalAmount, i.currency, i.status, s.id AS studentId,
         CONCAT(s.first_name, ' ', s.last_name) AS studentName, s.admission_number AS admissionNumber,
         COALESCE(SUM(p.amount), 0) AS paidAmount, i.total_amount - COALESCE(SUM(p.amount), 0) AS balance
         FROM student_invoices i JOIN students s ON s.id = i.student_id
         LEFT JOIN payments p ON p.invoice_id = i.id
         WHERE (? = FALSE OR EXISTS (SELECT 1 FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id WHERE sg.student_id = s.id AND g.user_id = ?))
         GROUP BY i.id ORDER BY i.issued_on DESC LIMIT 500`, [parent, userId]);
    const [fees] = canManageFees(req) ? await pool.execute(`SELECT f.id, f.fee_name AS name, f.amount, f.currency, c.name AS className, ay.name AS academicYear, t.name AS term FROM fee_structures f JOIN classes c ON c.id=f.class_id JOIN academic_years ay ON ay.id=f.academic_year_id LEFT JOIN terms t ON t.id=f.term_id ORDER BY ay.start_date DESC, c.name, f.fee_name`) : [[]];
    return res.json({ invoices, fees, canCollect: canManageFees(req) });
  } catch (error) { return next(error); }
}

export async function recordPayment(req, res, next) {
  if (!canManageFees(req)) return res.status(403).json({ message: 'You cannot record fee payments.' });
  const invoiceId = Number(req.body?.invoiceId); const amount = Number(req.body?.amount);
  const method = req.body?.method; const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim() : null;
  if (!Number.isInteger(invoiceId) || invoiceId < 1 || !Number.isFinite(amount) || amount <= 0 || !['cash','bank','mobile_money','other'].includes(method)) return bad(res, 'Enter a valid invoice, payment amount, and method.');
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[invoice]] = await connection.execute('SELECT id, total_amount, status FROM student_invoices WHERE id = ? FOR UPDATE', [invoiceId]);
    const [[paid]] = await connection.execute('SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id = ?', [invoiceId]);
    const balance = Number(invoice?.total_amount ?? 0) - Number(paid.paid);
    if (!invoice || invoice.status === 'cancelled' || amount > balance) { await connection.rollback(); return res.status(409).json({ message: 'Payment exceeds the remaining invoice balance or the invoice is unavailable.' }); }
    await connection.execute('INSERT INTO payments (invoice_id, amount, payment_method, transaction_reference, paid_at, received_by) VALUES (?, ?, ?, ?, NOW(), ?)', [invoiceId, amount, method, reference || null, req.auth.userId]);
    await connection.execute("UPDATE student_invoices SET status = ? WHERE id = ?", [amount === balance ? 'paid' : 'partially_paid', invoiceId]);
    await connection.commit(); return res.status(201).json({ message: 'Payment recorded.' });
  } catch (error) { await connection.rollback(); return next(error); } finally { connection.release(); }
}

export async function getHostel(_req, res, next) {
  try {
    const [[dormitories], [allocations], [welfare], [students], [years]] = await Promise.all([
      pool.execute(`SELECT d.id, d.name, d.capacity, COUNT(CASE WHEN ba.end_date IS NULL OR ba.end_date >= CURDATE() THEN ba.id END) AS occupied FROM dormitories d LEFT JOIN boarding_allocations ba ON ba.dormitory_id=d.id GROUP BY d.id ORDER BY d.name`),
      pool.execute(`SELECT ba.id, ba.student_id AS studentId, ba.dormitory_id AS dormitoryId, ba.academic_year_id AS academicYearId, ba.bed_label AS bedLabel, ba.start_date AS startDate, ba.end_date AS endDate, d.name AS dormitory, CONCAT(s.first_name,' ',s.last_name) AS studentName, s.admission_number AS admissionNumber FROM boarding_allocations ba JOIN dormitories d ON d.id=ba.dormitory_id JOIN students s ON s.id=ba.student_id ORDER BY ba.end_date IS NULL DESC, ba.start_date DESC LIMIT 500`),
      pool.execute(`SELECT bw.id, bw.student_id AS studentId, bw.record_type AS type, bw.title, bw.details, bw.recorded_at AS recordedAt, bw.follow_up AS followUp, CONCAT(s.first_name,' ',s.last_name) AS studentName FROM boarding_welfare_records bw JOIN students s ON s.id=bw.student_id ORDER BY bw.recorded_at DESC LIMIT 100`),
      pool.execute("SELECT id, admission_number AS admissionNumber, CONCAT(first_name, ' ', last_name) AS fullName FROM students WHERE status = 'active' ORDER BY last_name, first_name"),
      pool.execute('SELECT id, name FROM academic_years ORDER BY start_date DESC'),
    ]);
    return res.json({ dormitories, allocations, welfare, students, years });
  } catch (error) { return next(error); }
}

export async function createHostelAllocation(req, res, next) {
  if (!canManageHostel(req)) return res.status(403).json({ message: 'You cannot manage hostel placements.' });
  const studentId = Number(req.body?.studentId); const dormitoryId = Number(req.body?.dormitoryId);
  const academicYearId = Number(req.body?.academicYearId); const startDate = req.body?.startDate;
  const bedLabel = typeof req.body?.bedLabel === 'string' ? req.body.bedLabel.trim() : null;
  if (![studentId, dormitoryId, academicYearId].every((value) => Number.isInteger(value) && value > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate ?? '')) return bad(res, 'Choose a student, dormitory, academic year, and start date.');
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[dormitory]] = await connection.execute('SELECT capacity FROM dormitories WHERE id = ? FOR UPDATE', [dormitoryId]);
    const [[student]] = await connection.execute("SELECT id FROM students WHERE id = ? AND status = 'active'", [studentId]);
    const [[year]] = await connection.execute('SELECT id FROM academic_years WHERE id = ?', [academicYearId]);
    const [[{ occupied }]] = await connection.execute('SELECT COUNT(*) AS occupied FROM boarding_allocations WHERE dormitory_id = ? AND (end_date IS NULL OR end_date >= CURDATE())', [dormitoryId]);
    const [[existing]] = await connection.execute('SELECT id FROM boarding_allocations WHERE student_id = ? AND (end_date IS NULL OR end_date >= CURDATE()) LIMIT 1', [studentId]);
    if (!dormitory || !student || !year || existing || Number(occupied) >= Number(dormitory.capacity)) { await connection.rollback(); return res.status(409).json({ message: 'Student or dormitory is unavailable, already allocated, or at capacity.' }); }
    await connection.execute('INSERT INTO boarding_allocations (student_id, dormitory_id, academic_year_id, bed_label, start_date) VALUES (?, ?, ?, ?, ?)', [studentId, dormitoryId, academicYearId, bedLabel || null, startDate]);
    await connection.commit(); return res.status(201).json({ message: 'Hostel placement saved.' });
  } catch (error) { await connection.rollback(); return next(error); } finally { connection.release(); }
}

export async function endHostelAllocation(req, res, next) {
  if (!canManageHostel(req)) return res.status(403).json({ message: 'You cannot manage hostel placements.' });
  try {
    const [result] = await pool.execute('UPDATE boarding_allocations SET end_date = CURDATE() WHERE id = ? AND end_date IS NULL', [Number(req.params.id)]);
    return result.affectedRows ? res.json({ message: 'Hostel placement ended.' }) : res.status(404).json({ message: 'Active placement not found.' });
  } catch (error) { return next(error); }
}

export async function createHostelWelfareRecord(req, res, next) {
  if (!canManageHostel(req)) return res.status(403).json({ message: 'You cannot record hostel welfare notes.' });
  const { studentId, type, title, details, followUp } = req.body ?? {};
  if (!Number.isInteger(Number(studentId)) || Number(studentId) < 1 || !['observation','incident'].includes(type) || typeof title !== 'string' || !title.trim() || title.length > 180 || typeof details !== 'string' || !details.trim() || typeof followUp === 'string' && followUp.length > 2000) return bad(res, 'Enter a student, record type, title, and details.');
  try {
    const [[student]] = await pool.execute('SELECT id FROM students WHERE id = ?', [Number(studentId)]);
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    await pool.execute('INSERT INTO boarding_welfare_records (student_id, recorded_by, record_type, title, details, follow_up) VALUES (?, ?, ?, ?, ?, ?)', [Number(studentId), req.auth.userId, type, title.trim(), details.trim(), typeof followUp === 'string' ? followUp.trim() || null : null]);
    return res.status(201).json({ message: 'Welfare record saved.' });
  } catch (error) { return next(error); }
}

export async function getExpenses(_req, res, next) {
  try { const [expenses] = await pool.execute(`SELECT e.id, e.description, e.category, e.amount, e.currency, e.expense_date AS date, u.full_name AS recordedBy FROM expenses e LEFT JOIN users u ON u.id=e.recorded_by ORDER BY e.expense_date DESC LIMIT 500`); return res.json({ expenses }); }
  catch (error) { return next(error); }
}

export async function createExpense(req, res, next) {
  try {
    if (!canManageFees(req)) return res.status(403).json({ message: 'You cannot record expenses.' });
    const { description, category, amount, currency = 'RWF', date } = req.body ?? {};
    const numericAmount = Number(amount);
    if (typeof description !== 'string' || !description.trim() || description.length > 255 || typeof category !== 'string' || !category.trim() || category.length > 80 || !Number.isFinite(numericAmount) || numericAmount <= 0 || !/^[A-Z]{3}$/.test(currency) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return bad(res, 'Enter a description, category, positive amount, three-letter currency, and date.');
    const [result] = await pool.execute('INSERT INTO expenses (description, category, amount, currency, expense_date, recorded_by) VALUES (?, ?, ?, ?, ?, ?)', [description.trim(), category.trim(), numericAmount, currency, date, req.auth.userId]);
    return res.status(201).json({ id: result.insertId, message: 'Expense recorded.' });
  } catch (error) { return next(error); }
}
