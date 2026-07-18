// Cấu hình trong Apps Script > Project Settings > Script properties, không đưa vào mã nguồn.
const SPREADSHEET_ID_PROPERTY = "SPREADSHEET_ID";
const ADMIN_CODE_PROPERTY = "ADMIN_CODE";
const SUMMARY_SHEET_NAME = "KetQuaTongHop";
const DETAIL_SHEET_NAME = "ChiTietCauHoi";
const EXAM_SHEET_NAME = "DeThi";
const ANTI_CHEAT_SHEET_NAME = "NhatKyHanhVi";
const SESSION_SHEET_NAME = "PhienThi";

function doGet(e) {
  const spreadsheet = getTargetSpreadsheet();
  const action = e && e.parameter ? e.parameter.action : "";
  const callback = e && e.parameter ? e.parameter.callback : "";

  if (action === "getExam") {
    let response;

    try {
      response = {
        ok: true,
        exam: getSharedExam(e.parameter.examId || "")
      };
    } catch (error) {
      response = {
        ok: false,
        message: error.message
      };
    }

    if (callback) {
      return createJavascriptResponse(callback + "(" + JSON.stringify(response) + ");");
    }

    return createJsonResponse(response);
  }

  if (action === "grade") {
    let response;
    try {
      const payload = JSON.parse(e.parameter.payload || "{}");
      response = { ok: true, result: gradeSharedSubmission(payload) };
    } catch (error) {
      response = { ok: false, message: error.message };
    }
    return callback
      ? createJavascriptResponse(callback + "(" + JSON.stringify(response) + ");")
      : createJsonResponse(response);
  }

  if (action === "begin") {
    let response;
    try { response = { ok: true, session: createExamSession(JSON.parse(e.parameter.payload || "{}")) }; }
    catch (error) { response = { ok: false, message: error.message }; }
    return callback ? createJavascriptResponse(callback + "(" + JSON.stringify(response) + ");") : createJsonResponse(response);
  }

  if (action === "admin") {
    let response;
    try { response = { ok: true, data: handleAdminRequest(JSON.parse(e.parameter.payload || "{}")) }; }
    catch (error) { response = { ok: false, message: error.message }; }
    return callback ? createJavascriptResponse(callback + "(" + JSON.stringify(response) + ");") : createJsonResponse(response);
  }

  return createJsonResponse({
    ok: true,
    message: "Web app nhan ket qua thi dang hoat dong.",
    spreadsheetName: spreadsheet.getName(),
    spreadsheetUrl: spreadsheet.getUrl()
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const payload = parsePayload(e);
    const isExamPayload = payload && payload.type === "exam";
    const result = isExamPayload ? saveSharedExam(payload) : saveQuizResult(payload);

    return createJsonResponse({
      ok: true,
      submissionId: result.submissionId || "",
      examId: result.examId || "",
      spreadsheetUrl: result.spreadsheetUrl,
      emailStatus: result.emailStatus || "",
      message: isExamPayload ? "Da luu de thi." : "Da luu ket qua thi."
    });
  } catch (error) {
    return createJsonResponse({
      ok: false,
      message: error.message
    });
  } finally {
    lock.releaseLock();
  }
}

function testGhiThu() {
  const result = saveQuizResult({
    studentName: "Hoc vien test",
    studentEmail: "hocvientest@example.com",
    fileName: "De kiem tra ket noi",
    startedAt: new Date().toISOString(),
    submittedAt: new Date().toISOString(),
    total: 2,
    correct: 1,
    wrong: 1,
    score: 5,
    percent: 50,
    details: [
      {
        questionText: "Cau hoi ghi thu so 1",
        selectedAnswer: "A",
        correctAnswer: "A",
        isCorrect: true
      },
      {
        questionText: "Cau hoi ghi thu so 2",
        selectedAnswer: "B",
        correctAnswer: "C",
        isCorrect: false
      }
    ]
  });

  Logger.log("Da ghi thu thanh cong: " + result.spreadsheetUrl);
}

function saveQuizResult(payload) {
  validatePayload(payload);

  const spreadsheet = getTargetSpreadsheet();
  const summarySheet = getOrCreateSheet(spreadsheet, SUMMARY_SHEET_NAME, [
    "Ma bai nop",
    "Nguoi thi",
    "Email",
    "Ten file de",
    "Bat dau luc",
    "Nop luc",
    "Tong so cau",
    "So cau dung",
    "So cau sai",
    "Diem",
    "Ty le dung",
    "Roi tab",
    "Mat focus",
    "Thoat fullscreen",
    "Copy",
    "Paste",
    "Reload",
    "Tong su kien hanh vi",
    "Ngay ghi nhan",
    "Lop / don vi"
  ]);
  const detailSheet = getOrCreateSheet(spreadsheet, DETAIL_SHEET_NAME, [
    "Ma bai nop",
    "Nguoi thi",
    "Email",
    "STT",
    "Cau hoi",
    "Dap an da chon",
    "Dap an dung",
    "Ket qua"
  ]);
  const antiCheatSheet = getOrCreateSheet(spreadsheet, ANTI_CHEAT_SHEET_NAME, [
    "Ma bai nop",
    "Nguoi thi",
    "Email",
    "STT",
    "Thoi gian",
    "Loai su kien",
    "Mo ta",
    "Ma cau hoi",
    "So lan"
  ]);

  const submissionId = Utilities.getUuid();
  const recordedAt = new Date();
  const antiCheatSummary = payload.antiCheatSummary || {};

  summarySheet.appendRow([
    submissionId,
    payload.studentName || "",
    payload.studentEmail || "",
    payload.fileName || "",
    toDateOrText(payload.startedAt),
    toDateOrText(payload.submittedAt),
    payload.total || 0,
    payload.correct || 0,
    payload.wrong || 0,
    payload.score || 0,
    payload.percent || 0,
    antiCheatSummary.leaveTab || 0,
    antiCheatSummary.windowBlur || 0,
    antiCheatSummary.exitFullscreen || 0,
    antiCheatSummary.copyContent || 0,
    antiCheatSummary.pasteContent || 0,
    antiCheatSummary.pageReload || 0,
    antiCheatSummary.totalEvents || 0,
    recordedAt,
    payload.studentClass || ""
  ]);

  const detailRows = Array.isArray(payload.details)
    ? payload.details.map(function(detail, index) {
        return [
          submissionId,
          payload.studentName || "",
          payload.studentEmail || "",
          index + 1,
          detail.questionText || "",
          detail.selectedAnswer || "Chua chon",
          detail.correctAnswer || "",
          detail.isCorrect ? "Dung" : "Sai"
        ];
      })
    : [];

  if (detailRows.length > 0) {
    detailSheet
      .getRange(detailSheet.getLastRow() + 1, 1, detailRows.length, detailRows[0].length)
      .setValues(detailRows);
  }

  const antiCheatRows = Array.isArray(payload.antiCheatLog)
    ? payload.antiCheatLog.map(function(event, index) {
        return [
          submissionId,
          payload.studentName || "",
          payload.studentEmail || "",
          index + 1,
          toDateOrText(event.timestamp),
          event.type || "",
          event.message || "",
          event.questionId || "",
          event.count || ""
        ];
      })
    : [];

  if (antiCheatRows.length > 0) {
    antiCheatSheet
      .getRange(antiCheatSheet.getLastRow() + 1, 1, antiCheatRows.length, antiCheatRows[0].length)
      .setValues(antiCheatRows);
  }

  SpreadsheetApp.flush();
  const emailStatus = sendResultEmail(payload, submissionId);

  return {
    submissionId: submissionId,
    emailStatus: emailStatus,
    spreadsheetUrl: spreadsheet.getUrl()
  };
}

function sendResultEmail(payload, submissionId) {
  const settings = payload.settings || {};

  if (payload.sendEmailResult === false || settings.sendEmailResult === false) {
    return "Giao vien da tat gui email ket qua.";
  }

  const email = normalizeEmail(payload.studentEmail);

  if (!isValidEmail(email)) {
    return "Khong co email hop le de gui ket qua.";
  }

  try {
    MailApp.sendEmail({
      to: email,
      subject: "Ket qua bai thi trac nghiem - " + (payload.fileName || "Bai thi"),
      name: "He thong thi trac nghiem",
      body: buildResultEmailBody(payload, submissionId)
    });

    return "Da gui email ket qua.";
  } catch (error) {
    Logger.log("Khong gui duoc email ket qua: " + error.message);
    return "Loi gui email: " + error.message;
  }
}

function buildResultEmailBody(payload, submissionId) {
  const settings = payload.settings || {};
  const canShowScore = settings.showScoreAfterSubmit !== false;
  const canShowAnswers = settings.showAnswersAfterSubmit !== false;
  const details = Array.isArray(payload.details) ? payload.details : [];
  const detailLines = canShowAnswers
    ? details.map(function(detail, index) {
        return [
          "Cau " + (index + 1) + ": " + (detail.questionText || ""),
          "Da chon: " + (detail.selectedAnswer || "Chua chon"),
          "Dap an dung: " + (detail.correctAnswer || ""),
          "Ket qua: " + (detail.isCorrect ? "Dung" : "Sai")
        ].join("\n");
      }).join("\n\n")
    : "Giao vien chua bat che do xem dap an sau khi nop.";

  const body = [
    "Xin chao " + (payload.studentName || "hoc vien") + ",",
    "",
    "He thong da ghi nhan ket qua bai thi cua ban.",
    "",
    "Ma bai nop: " + submissionId,
    "Nguoi thi: " + (payload.studentName || ""),
    "Email: " + (payload.studentEmail || ""),
    "Lop / don vi: " + (payload.studentClass || ""),
    "Ten de: " + (payload.fileName || ""),
    "Bat dau luc: " + formatDateTimeForEmail(payload.startedAt),
    "Nop luc: " + formatDateTimeForEmail(payload.submittedAt),
    "Tong so cau: " + (payload.total || 0),
    "So cau dung: " + (canShowScore ? payload.correct || 0 : "Cho cong bo"),
    "So cau sai: " + (canShowScore ? payload.wrong || 0 : "Cho cong bo"),
    "Diem: " + (canShowScore ? (payload.score || 0) + "/10" : "Cho cong bo"),
    "Ty le dung: " + (canShowScore ? (payload.percent || 0) + "%" : "Cho cong bo"),
    "",
    "Chi tiet cau hoi:",
    detailLines || "Khong co chi tiet cau hoi.",
    "",
    "Ket qua da duoc luu vao he thong cua giao vien."
  ].join("\n");

  return body.length > 50000
    ? body.slice(0, 50000) + "\n\nNoi dung email da duoc rut gon vi bai thi qua dai."
    : body;
}

function saveSharedExam(payload) {
  validateExamPayload(payload);

  const spreadsheet = getTargetSpreadsheet();
  const examSheet = getOrCreateSheet(spreadsheet, EXAM_SHEET_NAME, [
    "Ma de",
    "Ten de",
    "Tuy chon",
    "Cau hoi",
    "Ngay tao/cap nhat"
  ]);
  const examId = String(payload.examId || "").trim();
  const now = new Date();
  const row = [
    examId,
    payload.fileName || "",
    JSON.stringify(payload.settings || {}),
    JSON.stringify(payload.questions || []),
    now
  ];
  const existingRow = findRowByFirstColumn(examSheet, examId);

  if (existingRow > 0) {
    examSheet.getRange(existingRow, 1, 1, row.length).setValues([row]);
  } else {
    examSheet.appendRow(row);
  }

  SpreadsheetApp.flush();

  return {
    examId: examId,
    spreadsheetUrl: spreadsheet.getUrl()
  };
}

function getSharedExam(examId) {
  const safeExamId = String(examId || "").trim();

  if (!safeExamId) {
    throw new Error("Thieu ma de thi.");
  }

  const spreadsheet = getTargetSpreadsheet();
  const examSheet = spreadsheet.getSheetByName(EXAM_SHEET_NAME);

  if (!examSheet) {
    throw new Error("Chua co sheet DeThi.");
  }

  const rowIndex = findRowByFirstColumn(examSheet, safeExamId);

  if (rowIndex <= 0) {
    throw new Error("Khong tim thay de thi.");
  }

  const row = examSheet.getRange(rowIndex, 1, 1, 5).getValues()[0];

  const storedQuestions = row[3] ? JSON.parse(row[3]) : [];
  return {
    examId: row[0],
    fileName: row[1],
    settings: row[2] ? JSON.parse(row[2]) : {},
    questions: storedQuestions.map(function(question) {
      return { text: question.text || "", options: question.options || {} };
    })
  };
}

function gradeSharedSubmission(payload) {
  if (!payload || !payload.examId || !payload.studentName) {
    throw new Error("Du lieu bai nop khong hop le.");
  }

  const session = getActiveSession(payload.sessionId, payload.examId, payload.studentEmail || payload.studentName);
  const storedExam = getStoredExam(payload.examId);
  const answers = payload.answers || {};
  const includedQuestionIds = Array.isArray(payload.questionIds) && payload.questionIds.length
    ? payload.questionIds : storedExam.questions.map(function(question, index) { return "shared-" + (index + 1); });
  const details = includedQuestionIds.map(function(questionId) {
    const index = Number(String(questionId).replace(/^shared-/, "")) - 1;
    const question = storedExam.questions[index];
    if (!question) throw new Error("Cau hoi bai nop khong hop le.");
    const selectedAnswer = String(answers[questionId] || "");
    const isCorrect = selectedAnswer === question.correctAnswer;
    return {
      questionText: question.text || "",
      options: question.options || {},
      selectedAnswer: selectedAnswer,
      correctAnswer: question.correctAnswer || "",
      isCorrect: isCorrect
    };
  });
  const total = details.length;
  const correct = details.filter(function(detail) { return detail.isCorrect; }).length;
  const result = {
    studentName: payload.studentName,
    studentEmail: payload.studentEmail || "",
    studentClass: payload.studentClass || "",
    examId: storedExam.examId,
    fileName: storedExam.fileName,
    startedAt: payload.startedAt || new Date().toISOString(),
    submittedAt: new Date().toISOString(),
    total: total,
    correct: correct,
    wrong: total - correct,
    score: total ? Number((correct / total * 10).toFixed(2)) : 0,
    percent: total ? Number((correct / total * 100).toFixed(2)) : 0,
    details: details,
    settings: storedExam.settings,
    sendEmailResult: storedExam.settings.sendEmailResult !== false,
    antiCheatSummary: payload.antiCheatSummary || {},
    antiCheatLog: payload.antiCheatLog || []
  };
  const saved = saveQuizResult(result);
  markSessionSubmitted(session.sessionRow);
  const clientResult = {
    studentName: result.studentName,
    studentEmail: result.studentEmail,
    studentClass: result.studentClass,
    examId: result.examId,
    fileName: result.fileName,
    startedAt: result.startedAt,
    submittedAt: result.submittedAt,
    total: result.total,
    correct: result.correct,
    wrong: result.wrong,
    score: result.score,
    percent: result.percent,
    details: [],
    settings: Object.assign({}, result.settings, { showAnswersAfterSubmit: false }),
    antiCheatSummary: result.antiCheatSummary,
    antiCheatLog: result.antiCheatLog,
    uploadStatus: saved.emailStatus || "Da luu ket qua"
  };
  return clientResult;
}

function createExamSession(payload) {
  if (!payload || !payload.examId || !payload.studentName) throw new Error("Thieu thong tin nguoi thi.");
  const exam = getStoredExam(payload.examId);
  const settings = exam.settings || {};
  if (settings.isLocked) throw new Error("Bai thi dang bi khoa.");
  const now = new Date();
  const from = settings.availableFrom ? new Date(settings.availableFrom) : null;
  const until = settings.availableUntil ? new Date(settings.availableUntil) : null;
  if (from && now < from) throw new Error("Bai thi chua mo.");
  if (until && now > until) throw new Error("Bai thi da het han.");
  if (settings.accessCode && String(payload.accessCode || "") !== String(settings.accessCode)) throw new Error("Ma lop hoac mat khau de khong dung.");
  const learner = normalizeEmail(payload.studentEmail) || String(payload.studentName).trim().toLowerCase();
  const sheet = getOrCreateSheet(getTargetSpreadsheet(), SESSION_SHEET_NAME, ["Ma phien", "Ma de", "Nguoi thi", "Email", "Bat dau", "Het han", "Da nop", "Ma nguoi thi"]);
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues() : [];
  const maxAttempts = Number(settings.maxAttempts || 1);
  const used = rows.filter(function(row) { return String(row[1]) === String(exam.examId) && String(row[7]) === learner && String(row[6]) === "TRUE"; }).length;
  if (used >= maxAttempts) throw new Error("Ban da dung het so lan lam bai.");
  const sessionId = Utilities.getUuid();
  const expiresAt = until || new Date(now.getTime() + Math.max(1, Number(settings.timeLimit || 60)) * 60000);
  sheet.appendRow([sessionId, exam.examId, payload.studentName, payload.studentEmail || "", now, expiresAt, false, learner]);
  return { sessionId: sessionId, serverStartedAt: now.toISOString(), serverExpiresAt: expiresAt.toISOString(), timeLimit: settings.timeLimit || "" };
}

function getActiveSession(sessionId, examId, learner) {
  const sheet = getTargetSpreadsheet().getSheetByName(SESSION_SHEET_NAME);
  if (!sheet) throw new Error("Khong tim thay phien thi.");
  const rows = sheet.getRange(2, 1, Math.max(0, sheet.getLastRow() - 1), 8).getValues();
  const learnerKey = normalizeEmail(learner) || String(learner).trim().toLowerCase();
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (String(row[0]) === String(sessionId) && String(row[1]) === String(examId) && String(row[7]) === learnerKey) {
      if (String(row[6]) === "TRUE") throw new Error("Phien thi da nop bai.");
      if (new Date() > new Date(row[5])) throw new Error("Phien thi da het han.");
      return { sessionRow: index + 2 };
    }
  }
  throw new Error("Phien thi khong hop le.");
}

function markSessionSubmitted(row) { getTargetSpreadsheet().getSheetByName(SESSION_SHEET_NAME).getRange(row, 7).setValue(true); }

function handleAdminRequest(payload) {
  const adminCode = String(PropertiesService.getScriptProperties().getProperty(ADMIN_CODE_PROPERTY) || "");
  if (!adminCode || String(payload.adminCode || "") !== adminCode) throw new Error("Ma quan tri khong dung.");
  const action = payload.action;
  if (action === "results") return getAdminResults(payload.examId || "");
  if (action === "lock" || action === "unlock") return setExamLocked(payload.examId, action === "lock");
  throw new Error("Yeu cau quan tri khong hop le.");
}

function setExamLocked(examId, isLocked) {
  const sheet = getTargetSpreadsheet().getSheetByName(EXAM_SHEET_NAME);
  const rowIndex = sheet ? findRowByFirstColumn(sheet, examId) : -1;
  if (rowIndex <= 0) throw new Error("Khong tim thay de thi.");
  const settings = JSON.parse(sheet.getRange(rowIndex, 3).getValue() || "{}");
  settings.isLocked = isLocked;
  sheet.getRange(rowIndex, 3).setValue(JSON.stringify(settings));
  return { examId: examId, isLocked: isLocked };
}

function getAdminResults(examId) {
  const sheet = getTargetSpreadsheet().getSheetByName(SUMMARY_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 20).getValues();
  return values.filter(function(row) { return !examId || String(row[3]) === String(examId); }).map(function(row) {
    return { submissionId: row[0], studentName: row[1], studentEmail: row[2], fileName: row[3], startedAt: row[4], submittedAt: row[5], total: row[6], correct: row[7], score: row[9], percent: row[10], studentClass: row[19] };
  });
}

function getStoredExam(examId) {
  const spreadsheet = getTargetSpreadsheet();
  const examSheet = spreadsheet.getSheetByName(EXAM_SHEET_NAME);
  const rowIndex = examSheet ? findRowByFirstColumn(examSheet, examId) : -1;
  if (rowIndex <= 0) throw new Error("Khong tim thay de thi.");
  const row = examSheet.getRange(rowIndex, 1, 1, 5).getValues()[0];
  return {
    examId: row[0], fileName: row[1], settings: row[2] ? JSON.parse(row[2]) : {},
    questions: row[3] ? JSON.parse(row[3]) : []
  };
}

function validateExamPayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Du lieu de thi khong hop le.");
  }

  if (!payload.examId) {
    throw new Error("Thieu ma de thi.");
  }

  if (!Array.isArray(payload.questions) || payload.questions.length === 0) {
    throw new Error("De thi chua co cau hoi.");
  }
}

function findRowByFirstColumn(sheet, value) {
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return -1;
  }

  const values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();

  for (let index = 0; index < values.length; index += 1) {
    if (String(values[index][0]) === String(value)) {
      return index + 2;
    }
  }

  return -1;
}

function getTargetSpreadsheet() {
  const configuredId = String(PropertiesService.getScriptProperties().getProperty(SPREADSHEET_ID_PROPERTY) || "").trim();

  if (configuredId) {
    return SpreadsheetApp.openById(configuredId);
  }

  const activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();

  if (activeSpreadsheet) {
    return activeSpreadsheet;
  }

  throw new Error("Chua cau hinh SPREADSHEET_ID trong Script properties.");
}

function parsePayload(e) {
  if (e && e.postData && e.postData.contents) {
    return JSON.parse(e.postData.contents);
  }

  if (e && e.parameter && e.parameter.payload) {
    return JSON.parse(e.parameter.payload);
  }

  throw new Error("Khong nhan duoc du lieu ket qua.");
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Du lieu ket qua khong hop le.");
  }

  if (!payload.studentName) {
    throw new Error("Thieu ten nguoi thi.");
  }
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function getOrCreateSheet(spreadsheet, sheetName, headers) {
  let sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < headers.length) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function toDateOrText(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date;
}

function formatDateTimeForEmail(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return Utilities.formatDate(date, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
}

function createJsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function createJavascriptResponse(source) {
  return ContentService
    .createTextOutput(source)
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
