import { collection, nextId, writeAudit } from "../config/mongo-store.js";

const roles = (req) => req.auth?.roles ?? [];
const canManage = (req) =>
  roles(req).some((role) => ["super_admin", "school_admin"].includes(role));
const canManageFees = (req) => canManage(req) || roles(req).includes("accountant");
const canManageLibrary = (req) => canManage(req) || roles(req).includes("librarian");
const canManageHostel = (req) => canManage(req) || roles(req).includes("patron");
const bad = (res, message) => res.status(400).json({ message });
const dateKey = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);
const sortDateDesc = (a, b, field) => new Date(b[field] ?? 0) - new Date(a[field] ?? 0);

async function insertRow(name, fields) {
  const id = await nextId(name);
  await collection(name).insertOne({ _id: id, id, ...fields });
  return id;
}

export async function getAcademics(_req, res, next) {
  try {
    const [years, terms, classes, subjects, enrollments] = await Promise.all([
      collection("academic_years").find({}).sort({ start_date: -1 }).toArray(),
      collection("terms").find({}).toArray(),
      collection("classes").find({}).toArray(),
      collection("subjects").find({}).sort({ name: 1 }).toArray(),
      collection("student_enrollments").find({ status: "active" }).toArray(),
    ]);
    const yearById = new Map(years.map((year) => [year.id, year]));
    const currentYear = years.find((year) => year.is_current);
    return res.json({
      years: years.map(({ id, name, start_date, end_date, is_current }) => ({
        id,
        name,
        startDate: start_date,
        endDate: end_date,
        isCurrent: Boolean(is_current),
      })),
      terms: terms
        .filter((term) => yearById.has(term.academic_year_id))
        .sort(
          (a, b) =>
            new Date(yearById.get(b.academic_year_id).start_date) -
              new Date(yearById.get(a.academic_year_id).start_date) ||
            new Date(a.start_date) - new Date(b.start_date),
        )
        .map((term) => ({
          id: term.id,
          name: term.name,
          startDate: term.start_date,
          endDate: term.end_date,
          academicYearId: term.academic_year_id,
          academicYear: yearById.get(term.academic_year_id).name,
        })),
      classes: classes
        .sort(
          (a, b) => String(a.level).localeCompare(String(b.level)) || a.name.localeCompare(b.name),
        )
        .map((row) => ({
          id: row.id,
          name: row.name,
          level: row.level,
          smdsCodeSegment: row.smds_code_segment,
          academicYearId: currentYear?.id ?? null,
          academicYear: currentYear?.name ?? null,
          students: enrollments.filter(
            (enrollment) =>
              enrollment.class_id === row.id && enrollment.academic_year_id === currentYear?.id,
          ).length,
        })),
      subjects: subjects.map(({ id, subject_code, name, description }) => ({
        id,
        code: subject_code,
        name,
        description,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createClass(req, res, next) {
  const baseName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const section = typeof req.body?.section === "string" ? req.body.section.trim() : "";
  const level = typeof req.body?.level === "string" ? req.body.level.trim() : "";
  const segment =
    typeof req.body?.smdsCodeSegment === "string"
      ? req.body.smdsCodeSegment.trim().toUpperCase()
      : "";
  const name = section ? `${baseName} - ${section}` : baseName;
  if (
    !baseName ||
    baseName.length > 80 ||
    section.length > 40 ||
    name.length > 80 ||
    !level ||
    level.length > 50 ||
    !/^[A-Z0-9]{1,10}$/.test(segment)
  )
    return bad(
      res,
      "Enter a class name, level, and unique 1â€“10 character code using letters or numbers.",
    );
  try {
    const duplicate = await collection("classes").findOne({
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      level: { $regex: `^${level.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    });
    if (duplicate)
      return res.status(409).json({ message: "A class with this name and level already exists." });
    const id = await insertRow("classes", {
      name,
      level,
      smds_code_segment: segment,
      created_at: new Date(),
    });
    await writeAudit({
      userId: req.auth.userId,
      action: "class_created",
      entityType: "class",
      entityId: id,
      details: { name, level, smdsCodeSegment: segment },
      ipAddress: req.ip,
    });
    return res.status(201).json({ id, message: "Class created." });
  } catch (error) {
    if (error.code === 11000)
      return res
        .status(409)
        .json({ message: "That class code is already in use. Choose a different code." });
    return next(error);
  }
}

export async function getLibrary(_req, res, next) {
  try {
    const [books, loans, students] = await Promise.all([
      collection("library_books").find({}).sort({ title: 1 }).toArray(),
      collection("book_loans").find({}).sort({ issued_at: -1 }).limit(300).toArray(),
      collection("students")
        .find({ status: "active" })
        .sort({ last_name: 1, first_name: 1 })
        .toArray(),
    ]);
    const [studentById, bookById] = [
      new Map(students.map((row) => [row.id, row])),
      new Map(books.map((row) => [row.id, row])),
    ];
    const allStudents = await collection("students").find({}).toArray();
    for (const row of allStudents) studentById.set(row.id, row);
    const borrowedByBook = new Map();
    for (const loan of loans)
      if (loan.loan_status === "borrowed")
        borrowedByBook.set(loan.book_id, (borrowedByBook.get(loan.book_id) ?? 0) + 1);
    return res.json({
      books: books.map((book) => ({
        id: book.id,
        isbn: book.isbn,
        title: book.title,
        author: book.author,
        category: book.category,
        copiesTotal: book.copies_total,
        copiesAvailable: Math.max(
          Number(book.copies_total) - (borrowedByBook.get(book.id) ?? 0),
          0,
        ),
      })),
      loans: loans.map((loan) => {
        const student = studentById.get(loan.student_id);
        return {
          id: loan.id,
          bookId: loan.book_id,
          studentId: loan.student_id,
          issuedAt: loan.issued_at,
          dueAt: loan.due_at,
          returnedAt: loan.returned_at,
          status: loan.loan_status,
          bookTitle: bookById.get(loan.book_id)?.title ?? null,
          studentName: student ? `${student.first_name} ${student.last_name}` : null,
          admissionNumber: student?.admission_number ?? null,
        };
      }),
      students: students.map((student) => ({
        id: student.id,
        admissionNumber: student.admission_number,
        fullName: `${student.first_name} ${student.last_name}`,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createLibraryBook(req, res, next) {
  try {
    if (!canManageLibrary(req))
      return res.status(403).json({ message: "You cannot manage library books." });
    const { title, author, isbn, category, copiesTotal } = req.body ?? {};
    const copies = Number(copiesTotal);
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 200 ||
      !Number.isInteger(copies) ||
      copies < 1 ||
      copies > 10000
    )
      return bad(res, "Enter a title and a valid copy count.");
    const id = await insertRow("library_books", {
      title: title.trim(),
      author: typeof author === "string" ? author.trim() || null : null,
      isbn: typeof isbn === "string" ? isbn.trim() || null : null,
      category: typeof category === "string" ? category.trim() || null : null,
      copies_total: copies,
      created_at: new Date(),
    });
    return res.status(201).json({ id, message: "Book added." });
  } catch (error) {
    return next(error);
  }
}

export async function createBookLoan(req, res, next) {
  try {
    if (!canManageLibrary(req))
      return res.status(403).json({ message: "You cannot issue library books." });
    const bookId = Number(req.body?.bookId);
    const studentId = Number(req.body?.studentId);
    const dueAt = req.body?.dueAt;
    if (
      !Number.isInteger(bookId) ||
      !Number.isInteger(studentId) ||
      typeof dueAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dueAt) ||
      dueAt < new Date().toISOString().slice(0, 10)
    )
      return bad(res, "Choose a book, student, and a future due date.");
    const [book, student, loans] = await Promise.all([
      collection("library_books").findOne({ id: bookId }),
      collection("students").findOne({ id: studentId, status: "active" }),
      collection("book_loans").find({ book_id: bookId, loan_status: "borrowed" }).toArray(),
    ]);
    if (!book || !student || loans.length >= Number(book.copies_total))
      return res
        .status(409)
        .json({ message: "The student is unavailable or no copy is available." });
    await insertRow("book_loans", {
      book_id: bookId,
      student_id: studentId,
      issued_at: new Date(),
      due_at: dueAt,
      loan_status: "borrowed",
    });
    return res.status(201).json({ message: "Book issued." });
  } catch (error) {
    return next(error);
  }
}

export async function returnBook(req, res, next) {
  try {
    if (!canManageLibrary(req))
      return res.status(403).json({ message: "You cannot return library books." });
    const result = await collection("book_loans").updateOne(
      { id: Number(req.params.id), loan_status: "borrowed" },
      { $set: { loan_status: "returned", returned_at: new Date() } },
    );
    return result.modifiedCount
      ? res.json({ message: "Book returned." })
      : res.status(404).json({ message: "Active loan not found." });
  } catch (error) {
    return next(error);
  }
}

export async function getFees(req, res, next) {
  try {
    const parent = roles(req).includes("parent") && !canManageFees(req);
    const [invoices, payments, students, guardians, links, feeRows, classes, years, terms] =
      await Promise.all([
        collection("student_invoices").find({}).sort({ issued_on: -1 }).limit(500).toArray(),
        collection("payments").find({}).toArray(),
        collection("students").find({}).toArray(),
        collection("guardians")
          .find({ user_id: Number(req.auth.userId) })
          .toArray(),
        collection("student_guardians").find({}).toArray(),
        canManageFees(req) ? collection("fee_structures").find({}).toArray() : Promise.resolve([]),
        canManageFees(req) ? collection("classes").find({}).toArray() : Promise.resolve([]),
        canManageFees(req) ? collection("academic_years").find({}).toArray() : Promise.resolve([]),
        canManageFees(req) ? collection("terms").find({}).toArray() : Promise.resolve([]),
      ]);
    const studentById = new Map(students.map((row) => [row.id, row]));
    const guardianIds = new Set(guardians.map((row) => row.id));
    const linkedStudentIds = new Set(
      links.filter((row) => guardianIds.has(row.guardian_id)).map((row) => row.student_id),
    );
    const feeById = new Map(feeRows.map((row) => [row.class_id, row]));
    const paidByInvoice = new Map();
    for (const payment of payments)
      paidByInvoice.set(
        payment.invoice_id,
        (paidByInvoice.get(payment.invoice_id) ?? 0) + Number(payment.amount),
      );
    const invoiceRows = invoices
      .filter((invoice) => !parent || linkedStudentIds.has(invoice.student_id))
      .map((invoice) => {
        const student = studentById.get(invoice.student_id);
        const paidAmount = paidByInvoice.get(invoice.id) ?? 0;
        return {
          id: invoice.id,
          invoiceNumber: invoice.invoice_number,
          issuedOn: invoice.issued_on,
          dueDate: invoice.due_date,
          totalAmount: invoice.total_amount,
          currency: invoice.currency,
          status: invoice.status,
          studentId: student?.id,
          studentName: student ? `${student.first_name} ${student.last_name}` : null,
          admissionNumber: student?.admission_number ?? null,
          paidAmount,
          balance: Number(invoice.total_amount) - paidAmount,
        };
      });
    const classById = new Map(classes.map((row) => [row.id, row]));
    const yearById = new Map(years.map((row) => [row.id, row]));
    const termById = new Map(terms.map((row) => [row.id, row]));
    const fees = feeRows.map((fee) => ({
      id: fee.id,
      name: fee.fee_name,
      amount: fee.amount,
      currency: fee.currency,
      className: classById.get(fee.class_id)?.name ?? null,
      academicYear: yearById.get(fee.academic_year_id)?.name ?? null,
      term: termById.get(fee.term_id)?.name ?? null,
    }));
    return res.json({ invoices: invoiceRows, fees, canCollect: canManageFees(req) });
  } catch (error) {
    return next(error);
  }
}

export async function recordPayment(req, res, next) {
  if (!canManageFees(req))
    return res.status(403).json({ message: "You cannot record fee payments." });
  const invoiceId = Number(req.body?.invoiceId);
  const amount = Number(req.body?.amount);
  const method = req.body?.method;
  const reference = typeof req.body?.reference === "string" ? req.body.reference.trim() : null;
  if (
    !Number.isInteger(invoiceId) ||
    invoiceId < 1 ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !["cash", "bank", "mobile_money", "other"].includes(method)
  )
    return bad(res, "Enter a valid invoice, payment amount, and method.");
  try {
    const [invoice, payments] = await Promise.all([
      collection("student_invoices").findOne({ id: invoiceId }),
      collection("payments").find({ invoice_id: invoiceId }).toArray(),
    ]);
    const paid = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const balance = Number(invoice?.total_amount ?? 0) - paid;
    if (!invoice || invoice.status === "cancelled" || amount > balance)
      return res.status(409).json({
        message: "Payment exceeds the remaining invoice balance or the invoice is unavailable.",
      });
    await insertRow("payments", {
      invoice_id: invoiceId,
      amount,
      payment_method: method,
      transaction_reference: reference || null,
      paid_at: new Date(),
      received_by: req.auth.userId,
    });
    await collection("student_invoices").updateOne(
      { id: invoiceId },
      { $set: { status: amount === balance ? "paid" : "partially_paid" } },
    );
    return res.status(201).json({ message: "Payment recorded." });
  } catch (error) {
    return next(error);
  }
}

export async function getHostel(_req, res, next) {
  try {
    const [dormitories, allocations, welfare, students, years] = await Promise.all([
      collection("dormitories").find({}).sort({ name: 1 }).toArray(),
      collection("boarding_allocations").find({}).sort({ start_date: -1 }).limit(500).toArray(),
      collection("boarding_welfare_records")
        .find({})
        .sort({ recorded_at: -1 })
        .limit(100)
        .toArray(),
      collection("students")
        .find({ status: "active" })
        .sort({ last_name: 1, first_name: 1 })
        .toArray(),
      collection("academic_years").find({}).sort({ start_date: -1 }).toArray(),
    ]);
    const allStudents = await collection("students").find({}).toArray();
    const studentById = new Map(allStudents.map((row) => [row.id, row]));
    const dormitoryById = new Map(dormitories.map((row) => [row.id, row]));
    const active = (row) =>
      !row.end_date || dateKey(row.end_date) >= new Date().toISOString().slice(0, 10);
    return res.json({
      dormitories: dormitories.map((dormitory) => ({
        id: dormitory.id,
        name: dormitory.name,
        capacity: dormitory.capacity,
        occupied: allocations.filter((row) => row.dormitory_id === dormitory.id && active(row))
          .length,
      })),
      allocations: allocations.map((row) => {
        const student = studentById.get(row.student_id);
        return {
          id: row.id,
          studentId: row.student_id,
          dormitoryId: row.dormitory_id,
          academicYearId: row.academic_year_id,
          bedLabel: row.bed_label,
          startDate: row.start_date,
          endDate: row.end_date,
          dormitory: dormitoryById.get(row.dormitory_id)?.name ?? null,
          studentName: student ? `${student.first_name} ${student.last_name}` : null,
          admissionNumber: student?.admission_number ?? null,
        };
      }),
      welfare: welfare.map((row) => {
        const student = studentById.get(row.student_id);
        return {
          id: row.id,
          studentId: row.student_id,
          type: row.record_type,
          title: row.title,
          details: row.details,
          recordedAt: row.recorded_at,
          followUp: row.follow_up,
          studentName: student ? `${student.first_name} ${student.last_name}` : null,
        };
      }),
      students: students.map((student) => ({
        id: student.id,
        admissionNumber: student.admission_number,
        fullName: `${student.first_name} ${student.last_name}`,
      })),
      years: years.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createHostelAllocation(req, res, next) {
  if (!canManageHostel(req))
    return res.status(403).json({ message: "You cannot manage hostel placements." });
  const studentId = Number(req.body?.studentId);
  const dormitoryId = Number(req.body?.dormitoryId);
  const academicYearId = Number(req.body?.academicYearId);
  const startDate = req.body?.startDate;
  const bedLabel = typeof req.body?.bedLabel === "string" ? req.body.bedLabel.trim() : null;
  if (
    ![studentId, dormitoryId, academicYearId].every(
      (value) => Number.isInteger(value) && value > 0,
    ) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate ?? "")
  )
    return bad(res, "Choose a student, dormitory, academic year, and start date.");
  try {
    const [dormitory, student, year, occupied, existing] = await Promise.all([
      collection("dormitories").findOne({ id: dormitoryId }),
      collection("students").findOne({ id: studentId, status: "active" }),
      collection("academic_years").findOne({ id: academicYearId }),
      collection("boarding_allocations").countDocuments({
        dormitory_id: dormitoryId,
        $or: [{ end_date: null }, { end_date: { $gte: new Date() } }],
      }),
      collection("boarding_allocations").findOne({
        student_id: studentId,
        $or: [{ end_date: null }, { end_date: { $gte: new Date() } }],
      }),
    ]);
    if (!dormitory || !student || !year || existing || occupied >= Number(dormitory.capacity))
      return res.status(409).json({
        message: "Student or dormitory is unavailable, already allocated, or at capacity.",
      });
    await insertRow("boarding_allocations", {
      student_id: studentId,
      dormitory_id: dormitoryId,
      academic_year_id: academicYearId,
      bed_label: bedLabel || null,
      start_date: startDate,
      end_date: null,
    });
    return res.status(201).json({ message: "Hostel placement saved." });
  } catch (error) {
    return next(error);
  }
}

export async function endHostelAllocation(req, res, next) {
  if (!canManageHostel(req))
    return res.status(403).json({ message: "You cannot manage hostel placements." });
  try {
    const result = await collection("boarding_allocations").updateOne(
      { id: Number(req.params.id), end_date: null },
      { $set: { end_date: new Date() } },
    );
    return result.modifiedCount
      ? res.json({ message: "Hostel placement ended." })
      : res.status(404).json({ message: "Active placement not found." });
  } catch (error) {
    return next(error);
  }
}

export async function createHostelWelfareRecord(req, res, next) {
  if (!canManageHostel(req))
    return res.status(403).json({ message: "You cannot record hostel welfare notes." });
  const { studentId, type, title, details, followUp } = req.body ?? {};
  if (
    !Number.isInteger(Number(studentId)) ||
    Number(studentId) < 1 ||
    !["observation", "incident"].includes(type) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 180 ||
    typeof details !== "string" ||
    !details.trim() ||
    (typeof followUp === "string" && followUp.length > 2000)
  )
    return bad(res, "Enter a student, record type, title, and details.");
  try {
    if (!(await collection("students").findOne({ id: Number(studentId) })))
      return res.status(404).json({ message: "Student not found." });
    await insertRow("boarding_welfare_records", {
      student_id: Number(studentId),
      recorded_by: req.auth.userId,
      record_type: type,
      title: title.trim(),
      details: details.trim(),
      follow_up: typeof followUp === "string" ? followUp.trim() || null : null,
      recorded_at: new Date(),
    });
    return res.status(201).json({ message: "Welfare record saved." });
  } catch (error) {
    return next(error);
  }
}

export async function getExpenses(_req, res, next) {
  try {
    const [expenses, users] = await Promise.all([
      collection("expenses").find({}).sort({ expense_date: -1 }).limit(500).toArray(),
      collection("users").find({}).toArray(),
    ]);
    const userById = new Map(users.map((user) => [user.id, user]));
    return res.json({
      expenses: expenses.map((row) => ({
        id: row.id,
        description: row.description,
        category: row.category,
        amount: row.amount,
        currency: row.currency,
        date: row.expense_date,
        recordedBy: userById.get(row.recorded_by)?.full_name ?? null,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createExpense(req, res, next) {
  try {
    if (!canManageFees(req))
      return res.status(403).json({ message: "You cannot record expenses." });
    const { description, category, amount, currency = "RWF", date } = req.body ?? {};
    const numericAmount = Number(amount);
    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.length > 255 ||
      typeof category !== "string" ||
      !category.trim() ||
      category.length > 80 ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      !/^[A-Z]{3}$/.test(currency) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")
    )
      return bad(
        res,
        "Enter a description, category, positive amount, three-letter currency, and date.",
      );
    const id = await insertRow("expenses", {
      description: description.trim(),
      category: category.trim(),
      amount: numericAmount,
      currency,
      expense_date: date,
      recorded_by: req.auth.userId,
      created_at: new Date(),
    });
    return res.status(201).json({ id, message: "Expense recorded." });
  } catch (error) {
    return next(error);
  }
}
